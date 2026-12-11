const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Mağazadaki 3.0.1'in okuyucu yazımları, v4 kurallarına karşı (PR 3.9 deploy'u öncesi).
// Yazımlar 3.0.1'in gönderdiği biçimde: lib/likeToggle.ts (transaction: kayıt + increment),
// features/story/services/commentMutations.ts (addDoc + hikâye commentsCount increment).
// Aynı dosya yayındaki (main) kurallara karşı da koşar; iki sonuç aynı olmalı.
//
//   npx firebase emulators:exec --only firestore --project demo-bluma-rules \
//     --config firebase.emulators.json "node --test scripts/tests/legacyClient301.rules.test.cjs"

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `legacy-${Date.now()}`;
const author = `${runId}-author`;
const reader = `${runId}-reader`;
const story = `stories/${runId}`;

function token(uid) {
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid,
    aud: projectId, iss: `https://securetoken.google.com/${projectId}`, iat: now, exp: now + 3600,
    email_verified: true, firebase: { sign_in_provider: 'password' } })}.`;
}
const str = value => ({ stringValue: value });
const int = value => ({ integerValue: String(value) });
const name = path => `${prefix}/${path}`;
const now = field => ({ fieldPath: field, setToServerValue: 'REQUEST_TIME' });
const bump = (field, by) => ({ fieldPath: field, increment: int(by) });

/** SDK'nın gönderdiği yazımlar. */
const W = {
  /** transaction.set(ref, { likesCount: increment(d) }, { merge: true }) */
  mergeBump: (path, by) => ({ update: { name: name(path), fields: {} }, updateMask: { fieldPaths: [] },
    updateTransforms: [bump('likesCount', by)] }),
  /** updateDoc(ref, { field: increment(d) }) */
  updateBump: (path, field, by) => ({ update: { name: name(path), fields: {} }, updateMask: { fieldPaths: [] },
    updateTransforms: [bump(field, by)], currentDocument: { exists: true } }),
  /** transaction.set(like, { userId, createdAt: serverTimestamp() }) */
  likeRecord: (path, uid) => ({ update: { name: name(path), fields: { userId: str(uid) } },
    updateTransforms: [now('createdAt')] }),
  remove: path => ({ delete: name(path) }),
  /** addDoc(comments, {...}) — 3.0.1'in yorum şekli */
  comment: (path, uid, extra = {}) => ({ update: { name: name(path), fields: {
    storyId: str(runId), userId: str(uid), content: str('Güzel bölüm'), likesCount: int(0),
    isEdited: { booleanValue: false }, parentId: { nullValue: null }, chapterIndex: int(0),
    chapterId: str('ch-1'), ...extra } }, updateTransforms: [now('createdAt'), now('updatedAt')],
    currentDocument: { exists: false } }),
};

async function commit(uid, writes) {
  const response = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: JSON.stringify({ writes }) });
  return response.status;
}
async function read(path, uid) {
  return (await fetch(`${base}/${path}`, { headers: { Authorization: `Bearer ${token(uid)}` } })).status;
}

before(async () => {
  await db.doc(`users/${reader}`).set({ username: 'okur' });
  await db.doc(story).set({ authorId: author, title: 'Eski istemci', isPublished: true,
    likesCount: 0, commentsCount: 0, viewsCount: 0 });
});
after(() => Promise.all([story, `users/${reader}`].map(path => db.recursiveDelete(db.doc(path)))));

const stats = id => `${story}/chapterStats/${id}`;

test('bölüm beğenisi: sayaç dokümanı yokken beğen, sonra geri al', async () => {
  assert.equal(await commit(reader, [W.likeRecord(`${stats('ch-new')}/likes/${reader}`, reader),
    W.mergeBump(stats('ch-new'), 1)]), 200);
  assert.equal(await commit(reader, [W.remove(`${stats('ch-new')}/likes/${reader}`),
    W.mergeBump(stats('ch-new'), -1)]), 200);
});

test('bölüm beğenisi: yeni istemcinin paragraf sayaçlarını yazdığı dokümanda da çalışır', async () => {
  await db.doc(stats('ch-1')).set({ paragraphCounts: { a1b2c3d4e5f60718: 3 }, lastParagraphKey: 'a1b2c3d4e5f60718',
    commentsCount: 3, paragraphAnchors: { a1b2c3d4e5f60718: 'a1b2c3d4e5f60719' } });
  assert.equal(await commit(reader, [W.likeRecord(`${stats('ch-1')}/likes/${reader}`, reader),
    W.mergeBump(stats('ch-1'), 1)]), 200);
  const data = (await db.doc(stats('ch-1')).get()).data();
  assert.equal(data.likesCount, 1);
  assert.deepEqual(data.paragraphCounts, { a1b2c3d4e5f60718: 3 }, 'paragraf sayaçları korunur');
  assert.equal(await commit(reader, [W.remove(`${stats('ch-1')}/likes/${reader}`),
    W.mergeBump(stats('ch-1'), -1)]), 200);
  assert.equal(await read(stats('ch-1'), reader), 200);
});

test('bölüm beğenisi: kayıtsız sayaç şişirme reddedilir (önceki gibi)', async () => {
  assert.equal(await commit(reader, [W.mergeBump(stats('ch-1'), 1)]), 403);
});

test('yorum: 3.0.1 şekliyle yaz, hikâye sayacını artır, sil, azalt', async () => {
  const path = `${story}/comments/${runId}-c1`;
  assert.equal(await commit(reader, [W.comment(path, reader)]), 200);
  assert.equal(await commit(reader, [W.updateBump(story, 'commentsCount', 1)]), 200);
  assert.equal(await commit(reader, [W.remove(path)]), 200);
  assert.equal(await commit(reader, [W.updateBump(story, 'commentsCount', -1)]), 200);
});

test('yorum beğenisi: yeni istemcinin paragraf yorumunu 3.0.1 okur, beğenir', async () => {
  const path = `${story}/comments/${runId}-p1`;
  await db.doc(path).set({ storyId: runId, userId: author, content: 'Paragraf yorumu', likesCount: 0,
    isEdited: false, parentId: null, chapterIndex: 0, chapterId: 'ch-1', paragraphKey: 'a1b2c3d4e5f60718',
    paragraphOrder: 4, paragraphExcerpt: 'Şehrin ışıkları söndüğünde…' });
  assert.equal(await read(path, reader), 200);
  assert.equal(await commit(reader, [W.likeRecord(`${path}/likes/${reader}`, reader),
    W.updateBump(path, 'likesCount', 1)]), 200);
});

test('hikâye beğenisi: nextChapter taşıyan hikâyede sayaç yolu değişmedi', async () => {
  await db.doc(story).update({ nextChapter: null });
  assert.equal(await commit(reader, [W.likeRecord(`${story}/likes/${reader}`, reader),
    W.updateBump(story, 'likesCount', 1)]), 200);
});

// Deploy tüm kural dosyasını değiştirir: wrapped-2026 dalındaki bloklar (yayında olabilir)
// bu dosyada da durmalı, yoksa v4 deploy'u Wrapped okumalarını kapatırdı.
// (Yayındaki main kurallarında bu bloklar yoksa bu test orada 403 görür; beklenen.)
test('Wrapped kuralları korunur: özet sahibine, topluluk sayısı girişliye, config herkese; yazım yok', async () => {
  await db.doc(`users/${reader}/wrapped/2026`).set({ year: 2026 });
  await db.doc('stats/community-2026').set({ readers: 1 });
  await db.doc('config/wrapped').set({ enabled: false });
  assert.equal(await read(`users/${reader}/wrapped/2026`, reader), 200);
  assert.equal(await read(`users/${reader}/wrapped/2026`, author), 403);
  assert.equal(await read('stats/community-2026', reader), 200);
  assert.equal((await fetch(`${base}/config/wrapped`)).status, 200);
  assert.equal(await commit(reader, [{ update: { name: name(`users/${reader}/wrapped/2026`), fields: {} } }]), 403);
  assert.equal(await commit(reader, [{ update: { name: name('config/wrapped'), fields: {} } }]), 403);
  await Promise.all(['stats/community-2026', 'config/wrapped'].map(path => db.doc(path).delete()));
});

// v4 Faz 4: yazar 3.0.1 editörünü kullanırken hikâyede planlı bölüm var (yeni sürümden planlandı).
// 3.0.1'in yayını (features/story/services/chapterPublication.ts, transaction) ve otomatik kaydı
// (chapterDraftStorage.ts, batch) bire bir gönderdiği biçimde. scheduledChapters'a hiç dokunmazlar;
// kurallar onları geçirmeli ve nextChapter bozulmamalı (yayındaki main kurallarında da aynı sonuç).
const val = data => {
  if (data === null) return { nullValue: null };
  if (data instanceof Date) return { timestampValue: data.toISOString() };
  if (Array.isArray(data)) return { arrayValue: { values: data.map(val) } };
  if (typeof data === 'number') return Number.isInteger(data) ? int(data) : { doubleValue: data };
  if (typeof data === 'boolean') return { booleanValue: data };
  return str(data);
};
const encode = data => Object.fromEntries(Object.entries(data).map(([key, item]) => [key, val(item)]));
const paths = data => ({ fieldPaths: Object.keys(data) });
const legacy = {
  /** writer.set(ref, { sourceId, title, content, order, wordCount, updatedAt }, { merge: true }) */
  chapter: (path, index, title, content) => {
    const data = { sourceId: `c${index}`, title, content, order: index, wordCount: content.split(' ').length };
    return { update: { name: name(path), fields: encode(data) }, updateMask: paths(data), updateTransforms: [now('updatedAt')] };
  },
  /** transaction.update(story, { ...chapterMetadata, chapterIds, chapterHashes, isPublished, lastNotifiedChapterCount, updatedAt }) */
  story: (titles) => {
    const data = { chapterTitles: titles, chapterWordCounts: titles.map(() => 2), chaptersCount: titles.length,
      isBook: titles.length > 1, readingTime: 1, chaptersInSubcollection: true, chapterIds: titles.map((_, i) => `c${i}`),
      chapterHashes: titles.map(() => 'abcd1234'), isPublished: true, lastNotifiedChapterCount: titles.length };
    return { update: { name: name(story), fields: encode(data) }, updateMask: paths(data),
      updateTransforms: [now('updatedAt')], currentDocument: { exists: true } };
  },
  /** batch.set(draftChapters/_meta, { ...chapterMetadata, updatedAt }) — birleştirmesiz */
  meta: (titles) => ({ update: { name: name(`${story}/draftChapters/_meta`), fields: encode({ chapterTitles: titles,
    chaptersCount: titles.length, chaptersInSubcollection: true }) }, updateTransforms: [now('updatedAt')] }),
};
const planned = `${story}/scheduledChapters/c-planned`;

async function withPlannedChapter() {
  const publishAt = new Date(Date.now() + 86400000);
  await db.doc(story).update({ nextChapter: { chapterId: 'c-planned', number: 3, title: 'Planlı', publishAt, premiere: true } });
  await db.doc(planned).set({ sourceId: 'c-planned', title: 'Planlı', content: 'Gizli metin', wordCount: 2, publishAt, premiere: true });
}
async function planIntact() {
  const data = (await db.doc(story).get()).data();
  assert.equal(data.nextChapter?.chapterId, 'c-planned', 'nextChapter bozulmadı');
  assert.equal((await db.doc(planned).get()).data()?.content, 'Gizli metin', 'planlı bölüm yerinde');
  assert.equal(await read(planned, reader), 403, 'okur planlı bölümü görmez');
}

test('3.0.1 editörü planlı bölümü olan hikâyede yayınlar; nextChapter\'a dokunmaz, geçer', async () => {
  await withPlannedChapter();
  assert.equal(await commit(author, [legacy.chapter(`${story}/chapters/0`, 0, 'Bir', 'Yayında metin'),
    legacy.story(['Bir'])]), 200, 'tek bölümlük yayın');
  await planIntact();
});

test('3.0.1 editörü yeni bölüm yayınlar ve otomatik kayıt yapar; scheduledChapters ve nextChapter bozulmaz', async () => {
  await withPlannedChapter();
  const titles = ['Bir', 'İki (eski editör)'];
  assert.equal(await commit(author, [legacy.chapter(`${story}/draftChapters/0`, 0, 'Bir', 'Yayında metin'),
    legacy.chapter(`${story}/draftChapters/1`, 1, titles[1], 'Yeni bölüm'), legacy.meta(titles)]), 200, 'otomatik kayıt');
  assert.equal(await commit(author, [legacy.chapter(`${story}/chapters/0`, 0, 'Bir', 'Yayında metin'),
    legacy.chapter(`${story}/chapters/1`, 1, titles[1], 'Yeni bölüm'), legacy.story(titles)]), 200, 'yeni bölüm yayını');
  await planIntact();
  assert.equal((await db.doc(story).get()).data().chaptersCount, 2);
});
