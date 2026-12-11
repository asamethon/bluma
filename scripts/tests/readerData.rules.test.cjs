const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// v4 Faz 3 okuyucu verisi: chapterExtras, nextChapter, chapterStats paragraf
// sayaçları ve paragraf yorumu alanları (docs/V4-FAZ3-PLANI.md §2).
//
// Çalıştırma (yalnız yerel demo emülatörü):
//   npx firebase emulators:exec --only firestore --project demo-bluma-rules \
//     --config firebase.emulators.json "node --test scripts/tests/readerData.rules.test.cjs"

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const app = initializeApp({ projectId });
const db = getFirestore(app);
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `reader-${Date.now()}`;
const author = `${runId}-author`;
const reader = `${runId}-reader`;
const paths = [];

function token(uid) {
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid,
    aud: projectId, iss: `https://securetoken.google.com/${projectId}`, iat: now, exp: now + 3600,
    email_verified: true, firebase: { sign_in_provider: 'password' },
  })}.`;
}

/** REST değeri: tamsayı, metin, bool, null, Date (timestamp), dizi değil düz nesne (map). */
function value(data) {
  if (data === null) return { nullValue: null };
  if (data instanceof Date) return { timestampValue: data.toISOString() };
  if (typeof data === 'number') return Number.isInteger(data) ? { integerValue: String(data) } : { doubleValue: data };
  // `{ double: 2 }`: tam sayı değerli double (React Native Firebase increment'inin yazdığı biçim).
  if (data && typeof data === 'object' && 'double' in data) return { doubleValue: data.double };
  if (typeof data === 'boolean') return { booleanValue: data };
  if (typeof data === 'object') return { mapValue: { fields: fields(data) } };
  return { stringValue: data };
}
function fields(data) {
  return Object.fromEntries(Object.entries(data).map(([key, item]) => [key, value(item)]));
}

async function write(path, data, uid) {
  const response = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: JSON.stringify({ writes: [{ update: { name: `${prefix}/${path}`, fields: fields(data) },
      updateMask: { fieldPaths: Object.keys(data).map(key => `\`${key}\``) } }] }) });
  return response.status;
}
async function read(path, uid) {
  const headers = uid ? { Authorization: `Bearer ${token(uid)}` } : {};
  return (await fetch(`${base}/${path}`, { headers })).status;
}
const expectWrite = async (path, data, uid, status, message) => {
  assert.equal(await write(path, data, uid), status, message);
};

async function freshStory(data = {}) {
  const path = `stories/${runId}-${paths.length}`;
  paths.push(path);
  await db.doc(path).set({ authorId: author, title: 'Okuyucu', isPublished: true,
    likesCount: 0, commentsCount: 0, viewsCount: 0, ...data });
  return path;
}

const SONG = {
  provider: 'itunes', trackId: 847718927, title: 'Gymnopedie No.1', artist: 'Erik Satie',
  artworkUrl: 'https://example.com/a.jpg', durationMs: 190981, appleMusicUrl: 'https://music.apple.com/x',
  storefront: 'tr',
};

before(() => db.doc(`users/${reader}`).set({ username: 'okur' }));
after(async () => {
  await Promise.all([...paths, `users/${reader}`].map(path => db.recursiveDelete(db.doc(path))));
  await deleteApp(app);
});

test('chapterExtras: yazar geçerli eki yazar, okur yazamaz, şekil zorlanır', async () => {
  const story = await freshStory();
  const extras = `${story}/chapterExtras/ch1`;
  await expectWrite(extras, { song: SONG, mood: 'rain', hasPoll: true, updatedAt: new Date() }, author, 200, 'yazar');
  await expectWrite(extras, { mood: 'cafe' }, reader, 403, 'okur yazamaz');
  await expectWrite(extras, { mood: 'storm' }, author, 403, 'bilinmeyen ruh hali');
  // Faz 4: premiere'i yalnız sunucu yazar (scheduledChapters.rules.test.cjs).
  await expectWrite(extras, { premiere: { startsAt: new Date() } }, author, 403, 'prömiyeri yazar yazamaz');
  await expectWrite(extras, { song: { ...SONG, provider: 'spotify' } }, author, 403, 'sağlayıcı');
  await expectWrite(extras, { song: { ...SONG, extra: 'x' } }, author, 403, 'şarkıda fazla alan');
  await expectWrite(extras, { secret: true }, author, 403, 'bilinmeyen alan');
});

test('chapterExtras okuma bölümle aynı: yayında herkes, taslakta yalnız yazar', async () => {
  const published = await freshStory();
  await db.doc(`${published}/chapterExtras/ch1`).set({ mood: 'sea' });
  assert.equal(await read(`${published}/chapterExtras/ch1`), 200, 'misafir okur');
  const draft = await freshStory({ isPublished: false });
  await db.doc(`${draft}/chapterExtras/ch1`).set({ mood: 'sea' });
  assert.equal(await read(`${draft}/chapterExtras/ch1`, reader), 403, 'taslakta okur yok');
  assert.equal(await read(`${draft}/chapterExtras/ch1`, author), 200, 'taslakta yazar');
});

test('nextChapter: yazar geçerli planı yazar ya da siler, bozuk şekil reddedilir', async () => {
  const story = await freshStory();
  const plan = { chapterId: 'ch9', number: 9, title: 'Son', publishAt: new Date(Date.now() + 86400000), premiere: true };
  // Faz 4: plan yalnız eşleşen planlı bölüm dokümanı varken yazılır.
  await db.doc(`${story}/scheduledChapters/ch9`).set({ sourceId: 'ch9', title: 'Son', content: 'x', wordCount: 1,
    publishAt: plan.publishAt, premiere: true });
  await expectWrite(story, { nextChapter: plan }, author, 200, 'geçerli plan');
  await expectWrite(story, { nextChapter: null }, author, 200, 'plan kaldırma');
  await expectWrite(story, { nextChapter: { ...plan, number: 0 } }, author, 403, 'sıra ≥ 1');
  await expectWrite(story, { nextChapter: { ...plan, publishAt: 'yarın' } }, author, 403, 'zaman timestamp');
  await expectWrite(story, { nextChapter: { ...plan, hack: 1 } }, author, 403, 'fazla alan');
  await expectWrite(story, { nextChapter: plan }, reader, 403, 'okur yazamaz');
});

test('chapterStats: okur tek paragrafı ±1 oynatır, toplu şişiremez', async () => {
  const story = await freshStory();
  const stats = `${story}/chapterStats/ch1`;
  await expectWrite(stats, { paragraphCounts: { a1: 1 }, lastParagraphKey: 'a1', commentsCount: 1 }, reader, 200, 'ilk yorum: oluşturma');
  await expectWrite(stats, { paragraphCounts: { a1: 2 }, lastParagraphKey: 'a1', commentsCount: 2 }, reader, 200, 'aynı paragraf +1');
  await expectWrite(stats, { paragraphCounts: { a1: 2, b2: 1 }, lastParagraphKey: 'b2' }, reader, 200, 'başka paragraf +1');
  await expectWrite(stats, { paragraphCounts: { a1: 1, b2: 1 }, lastParagraphKey: 'a1' }, reader, 200, 'yorum silme -1');
  await expectWrite(stats, { paragraphCounts: { a1: 9, b2: 1 }, lastParagraphKey: 'a1' }, reader, 403, 'tek adımdan fazla');
  await expectWrite(stats, { paragraphCounts: { a1: 2, b2: 2 }, lastParagraphKey: 'a1' }, reader, 403, 'iki paragraf birden');
  await expectWrite(stats, { paragraphCounts: { a1: 1, b2: 1 }, commentsCount: 40 }, reader, 403, 'bölüm sayacı şişirme');
  await expectWrite(stats, { paragraphCounts: { a1: 2, b2: 1 }, lastParagraphKey: 'b2' }, reader, 403, 'bildirilen anahtar başka');
  // Kayıtlı ipucu a1; b2'yi ipucu vermeden oynatmak reddedilir.
  await expectWrite(stats, { paragraphCounts: { a1: 1, b2: 2 } }, reader, 403, 'anahtar bildirilmeden');
  await expectWrite(stats, { commentsCount: 1 }, reader, 200, 'bölüm yorumu -1');
  await expectWrite(stats, { paragraphCounts: { a1: 1, b2: 1, c3: -1 }, lastParagraphKey: 'c3' }, reader, 403, 'negatif');
  // React Native Firebase increment'i double yazar: tam sayı değerli float geçer, kesirli geçmez.
  await expectWrite(stats, { paragraphCounts: { a1: 2.0000001, b2: 1 }, lastParagraphKey: 'a1' }, reader, 403, 'kesirli sayaç');
  await expectWrite(stats, { paragraphCounts: { a1: { double: 2 }, b2: 1 }, lastParagraphKey: 'a1' }, reader, 200, 'double +1 (RN increment)');
  await expectWrite(stats, { paragraphAnchors: { a1: 'ffff' } }, reader, 403, 'okur çapa yazamaz');
  await expectWrite(stats, { paragraphAnchors: { a1: 'ffff' } }, author, 200, 'yazar çapa taşır');
});

test('chapterStats: düz bölüm yorumu yalnız commentsCount ±1 oynatır (PR 3.12)', async () => {
  const story = await freshStory();
  const stats = `${story}/chapterStats/ch2`;
  await expectWrite(stats, { commentsCount: 1 }, reader, 200, 'ilk bölüm yorumu: oluşturma');
  await expectWrite(stats, { commentsCount: 2 }, reader, 200, 'bölüm yorumu +1');
  await expectWrite(stats, { commentsCount: 4 }, reader, 403, 'iki adım');
  await db.doc(stats).set({ likesCount: 3, commentsCount: 0 });
  await expectWrite(stats, { likesCount: 3, commentsCount: 1 }, reader, 200, 'beğenili dokümanda +1');
  await expectWrite(stats, { likesCount: 3, commentsCount: 0 }, reader, 200, '-1');
  await expectWrite(stats, { likesCount: 3, commentsCount: -1 }, reader, 403, 'sıfırın altı');
  await expectWrite(stats, { likesCount: 4, commentsCount: 1 }, reader, 403, 'beğeni sayacına dokunmadan');
});

test('chapterStats: beğeni yolu bozulmadı', async () => {
  const story = await freshStory();
  const stats = `${story}/chapterStats/ch1`;
  await expectWrite(stats, { likesCount: 5 }, reader, 403, 'kanıtsız beğeni');
  await db.doc(stats).set({ paragraphCounts: { a1: 2 }, likesCount: 0 });
  await expectWrite(stats, { likesCount: 1, paragraphCounts: { a1: 3 } }, reader, 403, 'beğeni ve paragraf karışık');
});

test('paragraf yorumu alanları doğrulanır', async () => {
  const story = await freshStory();
  const comment = { storyId: story, userId: reader, content: 'Güzel', likesCount: 0, chapterId: 'ch1' };
  await expectWrite(`${story}/comments/p1`, { ...comment, paragraphKey: 'a1b2c3d4e5f60718', paragraphOrder: 3,
    paragraphExcerpt: 'Kasabaya ilk kar düştüğünde…' }, reader, 200, 'geçerli paragraf yorumu');
  await expectWrite(`${story}/comments/p2`, { ...comment, paragraphKey: 'x'.repeat(40) }, reader, 403, 'uzun anahtar');
  await expectWrite(`${story}/comments/p3`, { ...comment, paragraphKey: 'a1', paragraphExcerpt: 'x'.repeat(200) },
    reader, 403, 'uzun alıntı');
  await expectWrite(`${story}/comments/p4`, comment, reader, 200, 'düz bölüm yorumu etkilenmedi');
});
