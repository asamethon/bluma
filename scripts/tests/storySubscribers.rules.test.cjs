const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Hikâye aboneliği (4.0.x OTA, "Yeni bölüm gelince haber ver"): stories/{id}/subscribers/{uid}.
// Sahibi kendi kaydını oluşturur (createdAt sunucu saati, isteğe bağlı kısa `src`) ve siler;
// yazar duyuruda listeler ve hikâyeyi silerken temizler; başkası okuyamaz, yazamaz.
// Çalıştırma: sh scripts/tests/rules.sh

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }, 'story-subscribers'));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `subs-${Date.now()}`;
const author = `${runId}-author`;
const reader = `${runId}-reader`;
const other = `${runId}-other`;
const storyId = `${runId}-story`;
const subscriber = uid => `stories/${storyId}/subscribers/${uid}`;

function token(uid) {
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid,
    aud: projectId, iss: `https://securetoken.google.com/${projectId}`, iat: now, exp: now + 3600,
    email_verified: true, firebase: { sign_in_provider: 'password' } })}.`;
}
const headers = uid => ({ 'Content-Type': 'application/json', ...(uid ? { Authorization: `Bearer ${token(uid)}` } : {}) });

/** RN Firebase setDoc({ createdAt: serverTimestamp(), src }) biçimi; `extra` ek alanlar. */
async function subscribe(uid, path, { src = 'chapter_end', extra = {}, clientTime = false } = {}) {
  const fields = { ...(src === null ? {} : { src: { stringValue: src } }), ...extra };
  if (clientTime) fields.createdAt = { timestampValue: new Date(Date.now() - 60_000).toISOString() };
  const response = await fetch(`${base}:commit`, { method: 'POST', headers: headers(uid),
    body: JSON.stringify({ writes: [{ update: { name: `${prefix}/${path}`, fields },
      ...(clientTime ? {} : { updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }] }) }] }) });
  return response.status;
}
async function request(method, uid, path) {
  return (await fetch(`${base}/${path}`, { method, headers: headers(uid) })).status;
}
/** Yazarın duyuru sorgusu: subscribers koleksiyonunu listeler. */
async function list(uid) {
  const response = await fetch(`${base}/stories/${storyId}:runQuery`, { method: 'POST', headers: headers(uid),
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'subscribers' }], limit: 500 } }) });
  return response.status;
}

before(async () => {
  await db.doc(`stories/${storyId}`).set({ authorId: author, title: 'Son Tren', isPublished: true });
});
after(async () => {
  for (const uid of [reader, other]) await db.doc(subscriber(uid)).delete();
  await db.doc(`stories/${storyId}`).delete();
});

test('okur kendi adına abone olur, kendi kaydını okur', async () => {
  assert.equal(await subscribe(reader, subscriber(reader)), 200);
  assert.equal(await request('GET', reader, subscriber(reader)), 200);
  assert.equal(await subscribe(other, subscriber(other), { src: null }), 200, 'src isteğe bağlı');
});

test('başkası adına abone olunamaz, misafir abone olamaz', async () => {
  assert.equal(await subscribe(other, subscriber(`${runId}-victim`)), 403);
  assert.equal(await subscribe(null, subscriber(`${runId}-guest`)), 403);
});

test('biçim: createdAt sunucu saati, yalnız createdAt + kısa src', async () => {
  const path = subscriber(`${runId}-shape`);
  const uid = `${runId}-shape`;
  assert.equal(await subscribe(uid, path, { clientTime: true }), 403, 'istemci saati');
  assert.equal(await subscribe(uid, path, { extra: { count: { integerValue: '3' } } }), 403, 'fazla alan');
  assert.equal(await subscribe(uid, path, { src: 'x'.repeat(33) }), 403, 'uzun src');
});

test('olmayan hikâyeye abone olunamaz', async () => {
  assert.equal(await subscribe(reader, `stories/${runId}-missing/subscribers/${reader}`), 403);
});

test('güncelleme yok: var olan kayıt üzerine yazılamaz', async () => {
  assert.equal(await subscribe(reader, subscriber(reader), { src: 'other' }), 403);
});

test('yazar duyuruda listeler; okur ve başkası listeleyemez, başkasının kaydını okuyamaz', async () => {
  assert.equal(await list(author), 200);
  assert.equal(await list(reader), 403);
  assert.equal(await list(null), 403);
  assert.equal(await request('GET', other, subscriber(reader)), 403);
});

test('okur aboneliği kapatır (siler); başkası silemez; yazar temizler', async () => {
  assert.equal(await request('DELETE', other, subscriber(reader)), 403);
  assert.equal(await request('DELETE', reader, subscriber(reader)), 200);
  assert.equal(await subscribe(reader, subscriber(reader)), 200, 'yeniden abone olunabilir');
  assert.equal(await request('DELETE', author, subscriber(other)), 200);
});
