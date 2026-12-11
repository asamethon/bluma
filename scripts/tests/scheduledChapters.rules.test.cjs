const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

// v4 Faz 4 yazar verisi: scheduledChapters, nextChapter yazımı, chapterExtras.premiere,
// users/{uid}/storyMutes (docs/V4-FAZ4-PLANI.md §2). Yazımlar istemcinin gönderdiği
// biçimde (features/story/services/scheduledChapters.ts): planlama tek batch.
//
//   sh scripts/tests/rules.sh

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const app = initializeApp({ projectId }, 'scheduled-chapters');
const db = getFirestore(app);
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `sched-${Date.now()}`;
const author = `${runId}-author`;
const other = `${runId}-other`;
const reader = `${runId}-reader`;
const paths = [];
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

function token(uid) {
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid,
    aud: projectId, iss: `https://securetoken.google.com/${projectId}`, iat: now, exp: now + 3600,
    email_verified: true, firebase: { sign_in_provider: 'password' } })}.`;
}
function value(data) {
  if (data === null) return { nullValue: null };
  if (data instanceof Date) return { timestampValue: data.toISOString() };
  if (Array.isArray(data)) return { arrayValue: { values: data.map(value) } };
  if (typeof data === 'number') return Number.isInteger(data) ? { integerValue: String(data) } : { doubleValue: data };
  if (typeof data === 'boolean') return { booleanValue: data };
  if (typeof data === 'object') return { mapValue: { fields: fields(data) } };
  return { stringValue: data };
}
function fields(data) {
  return Object.fromEntries(Object.entries(data).map(([key, item]) => [key, value(item)]));
}
const name = path => `${prefix}/${path}`;
const mask = data => ({ fieldPaths: Object.keys(data).map(key => `\`${key}\``) });
const now = field => ({ fieldPath: field, setToServerValue: 'REQUEST_TIME' });
/** İstemcinin yazımları: batch.set (tam), batch.update (alan maskesi + var olmalı), delete. */
const W = {
  set: (path, data, transforms = []) => ({ update: { name: name(path), fields: fields(data) }, updateTransforms: transforms }),
  update: (path, data) => ({ update: { name: name(path), fields: fields(data) }, updateMask: mask(data),
    currentDocument: { exists: true } }),
  remove: path => ({ delete: name(path) }),
};
async function commit(uid, writes) {
  const response = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: JSON.stringify({ writes }) });
  return response.status;
}
async function read(path, uid) {
  const headers = uid ? { Authorization: `Bearer ${token(uid)}` } : {};
  return (await fetch(`${base}/${path}`, { headers })).status;
}

async function freshStory(data = {}) {
  const path = `stories/${runId}-${paths.length}`;
  paths.push(path);
  await db.doc(path).set({ authorId: author, title: 'Planlı', isPublished: true, chaptersCount: 1,
    chapterIds: ['ch1'], likesCount: 0, commentsCount: 0, viewsCount: 0, ...data });
  return path;
}
const scheduled = (id, publishAt, extra = {}) => ({ sourceId: id, title: 'İkinci bölüm', content: 'Planlı metin',
  wordCount: 2, publishAt: new Date(publishAt), premiere: true, ...extra });
const plan = (id, publishAt) => ({ chapterId: id, number: 2, title: 'İkinci bölüm', publishAt: new Date(publishAt), premiere: true });
/** scheduleChapter'ın batch'i: planlı doküman + taslak (+ _meta) + nextChapter. */
const scheduleBatch = (story, id, publishAt) => [
  W.set(`${story}/scheduledChapters/${id}`, scheduled(id, publishAt), [now('updatedAt')]),
  W.set(`${story}/draftChapters/_meta`, { chaptersCount: 1 }, [now('updatedAt')]),
  W.update(story, { nextChapter: plan(id, publishAt) }),
];

before(() => db.doc(`users/${reader}`).set({ username: 'okur' }));
after(async () => {
  await Promise.all([...paths, ...[author, other, reader].map(uid => `users/${uid}`)]
    .map(path => db.recursiveDelete(db.doc(path))));
  await deleteApp(app);
});

test('yazar planlar: tek batch kabul; okur ve misafir planlı bölümü okuyamaz, yazar okur', async () => {
  const story = await freshStory();
  assert.equal(await commit(author, scheduleBatch(story, 'ch2', Date.now() + 2 * DAY)), 200, 'planlama');
  assert.equal(await read(`${story}/scheduledChapters/ch2`, reader), 403, 'okur');
  assert.equal(await read(`${story}/scheduledChapters/ch2`), 403, 'misafir');
  assert.equal(await read(`${story}/scheduledChapters/ch2`, author), 200, 'yazar');
  assert.equal((await db.doc(story).get()).data().nextChapter.chapterId, 'ch2');
});

test('başka yazar ve okur planlayamaz, planlı dokümanı silemez', async () => {
  const story = await freshStory();
  assert.equal(await commit(other, scheduleBatch(story, 'ch2', Date.now() + DAY)), 403, 'başka yazar');
  await db.doc(`${story}/scheduledChapters/ch2`).set(scheduled('ch2', Date.now() + DAY));
  assert.equal(await commit(reader, [W.remove(`${story}/scheduledChapters/ch2`)]), 403, 'okur silemez');
  assert.equal(await commit(other, [W.update(`${story}/scheduledChapters/ch2`, { content: 'el koyma' })]), 403, 'başka yazar düzeltemez');
});

test('geçmiş zaman ve 30 günden uzak plan reddedilir', async () => {
  const story = await freshStory();
  assert.equal(await commit(author, scheduleBatch(story, 'ch2', Date.now() - MINUTE)), 403, 'geçmiş');
  assert.equal(await commit(author, scheduleBatch(story, 'ch2', Date.now() + 32 * DAY)), 403, '32 gün');
  assert.equal(await commit(author, scheduleBatch(story, 'ch2', Date.now() + 5 * MINUTE)), 200, '5 dk (Native testler)');
});

test('nextChapter planlı doküman olmadan reddedilir; null her zaman yazılır', async () => {
  const story = await freshStory();
  assert.equal(await commit(author, [W.update(story, { nextChapter: plan('ch9', Date.now() + DAY) })]), 403, 'dokümansız plan');
  await db.doc(`${story}/scheduledChapters/ch9`).set(scheduled('ch9', Date.now() + DAY));
  assert.equal(await commit(author, [W.update(story, { nextChapter: plan('ch9', Date.now() + DAY) })]), 200, 'doküman varken');
  assert.equal(await commit(author, [W.update(story, { nextChapter: { ...plan('ch9', Date.now()), hack: 1 } })]), 403, 'bozuk şekil');
  assert.equal(await commit(author, [W.update(story, { nextChapter: null })]), 200, 'kaldırma');
});

test('planlı doküman nextChapter göstermeden ve yayında olmayan hikâyede oluşturulamaz', async () => {
  const story = await freshStory();
  const alone = [W.set(`${story}/scheduledChapters/ch2`, scheduled('ch2', Date.now() + DAY))];
  assert.equal(await commit(author, alone), 403, 'nextChapter yok');
  const draft = await freshStory({ isPublished: false, chaptersCount: 0, chapterIds: [] });
  assert.equal(await commit(author, scheduleBatch(draft, 'ch1', Date.now() + DAY)), 403, 'ilk bölüm planlanamaz');
  const fake = [W.set(`${story}/scheduledChapters/ch2`, scheduled('ch3', Date.now() + DAY)),
    W.update(story, { nextChapter: plan('ch2', Date.now() + DAY) })];
  assert.equal(await commit(author, fake), 403, 'sourceId kimlikle aynı olmalı');
});

test('otomatik kayıt metni zamanı değiştirmeden düzeltir; zaman değişikliği pencereye tabi', async () => {
  const story = await freshStory();
  await db.doc(`${story}/scheduledChapters/ch2`).set(scheduled('ch2', Date.now() - MINUTE));
  const fix = { title: 'Düzeltilmiş', content: 'Son dakika düzeltmesi', wordCount: 3 };
  assert.equal(await commit(author, [W.update(`${story}/scheduledChapters/ch2`, fix)]), 200, 'geç kalan planda düzeltme');
  assert.equal(await commit(author, [W.update(`${story}/scheduledChapters/ch2`,
    { publishAt: new Date(Date.now() - 2 * MINUTE) })]), 403, 'geçmişe taşıma');
  assert.equal(await commit(author, [W.update(`${story}/scheduledChapters/ch2`, { publishAt: new Date(Date.now() + DAY) }),
    W.update(story, { nextChapter: plan('ch2', Date.now() + DAY) })]), 200, 'zamanı değiştir (iki doküman)');
  assert.equal(await commit(author, [W.update(`${story}/scheduledChapters/ch2`, { secret: 1 })]), 403, 'fazla alan');
});

test('iptal ve şimdi yayınla: planlı doküman silinir, nextChapter null', async () => {
  const story = await freshStory();
  assert.equal(await commit(author, scheduleBatch(story, 'ch2', Date.now() + DAY)), 200);
  assert.equal(await commit(author, [W.set(`${story}/draftChapters/1`, { sourceId: 'ch2', title: 'İkinci', content: 'x', order: 1 }),
    W.remove(`${story}/scheduledChapters/ch2`), W.update(story, { nextChapter: null })]), 200, 'iptal');
  assert.equal((await db.doc(`${story}/scheduledChapters/ch2`).get()).exists, false);
});

test('yazar chapterExtras.premiere yazamaz; sunucunun yazdığını koruyarak diğer ekleri yazar', async () => {
  const story = await freshStory();
  const extras = `${story}/chapterExtras/ch1`;
  const premiere = { premiere: { startsAt: new Date() } };
  assert.equal(await commit(author, [W.set(extras, { mood: 'rain', ...premiere })]), 403, 'oluştururken');
  assert.equal(await commit(author, [W.set(extras, { mood: 'rain', hasPoll: true })]), 200, 'premiere yok');
  assert.equal(await commit(author, [W.update(extras, premiere)]), 403, 'güncellerken');
  await db.doc(extras).set({ mood: 'rain', premiere: { startsAt: Timestamp.now() } });
  assert.equal(await commit(author, [W.update(extras, { mood: 'cafe' })]), 200, 'sunucunun premiere\'i dururken');
  assert.equal(await commit(author, [W.update(extras, { premiere: { startsAt: new Date(Date.now() + DAY) } })]), 403, 'değiştiremez');
  assert.equal(await commit(author, [W.remove(extras)]), 200, 'bölüm silinince ekler silinir');
});

test('storyMutes: yalnız sahibi okur, yazar, siler; şekil zorlanır', async () => {
  const path = `users/${reader}/storyMutes/s1`;
  assert.equal(await commit(reader, [W.set(path, {}, [now('createdAt')])]), 200, 'kapat');
  assert.equal(await read(path, reader), 200, 'sahibi okur');
  assert.equal(await read(path, other), 403, 'başkası okuyamaz');
  assert.equal(await commit(other, [W.set(path, {}, [now('createdAt')])]), 403, 'başkası yazamaz');
  assert.equal(await commit(reader, [W.set(path, { reason: 'x' }, [now('createdAt')])]), 403, 'fazla alan');
  assert.equal(await commit(reader, [W.remove(path)]), 200, 'aç');
});
