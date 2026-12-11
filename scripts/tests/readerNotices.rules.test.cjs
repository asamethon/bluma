const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

// Okuyucu bildirimleri (PR 3.13): chapterReminder_<bölüm>_<alıcı> ve pollResult_<bölüm>_<alıcı>
// kimlikleri deterministik, yalnız Akış servisi (Admin SDK) yazar. İstemci bu önekle bildirim
// oluşturamaz (asıl bildirimi önceden doldurup engelleyemesin). 3.0.1'in rastgele kimlikli
// ve v4'ün commentLike_… kimlikli yazımları etkilenmez.

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }, 'reader-notices'));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `rnotice-${Date.now()}`;
const author = `${runId}-author`;
const reader = `${runId}-reader`;
const created = [];

function token(uid) {
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid,
    aud: projectId, iss: `https://securetoken.google.com/${projectId}`, iat: now, exp: now + 3600,
    email_verified: true, firebase: { sign_in_provider: 'password' } })}.`;
}
const str = value => ({ stringValue: value });
const name = path => `${prefix}/${path}`;
const now = field => ({ fieldPath: field, setToServerValue: 'REQUEST_TIME' });

/** 3.0.1 createNotification biçimi: setDoc (compact + iki serverTimestamp). */
async function clientNotify(uid, id, type = 'like') {
  created.push(id);
  const response = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: JSON.stringify({ writes: [{ update: { name: name(`notifications/${id}`), fields: {
      userId: str(author), senderId: str(uid), type: str(type), title: str('Başlık'), message: str('Metin'),
      isRead: { booleanValue: false } } },
    updateTransforms: [now('createdAt'), now('updatedAt')] }] }) });
  return response.status;
}

async function request(method, uid, path, body) {
  const response = await fetch(`${base}/${path}${method === 'PATCH' ? '?updateMask.fieldPaths=isRead' : ''}`, {
    method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: body ? JSON.stringify(body) : undefined });
  return response.status;
}

after(() => Promise.all(created.map(id => db.doc(`notifications/${id}`).delete())));

test('istemci okuyucu bildirimi önekiyle oluşturamaz (kendisine de, başkasına da)', async () => {
  assert.equal(await clientNotify(reader, `chapterReminder_c9_${author}`), 403, 'başkası adına hatırlatma');
  assert.equal(await clientNotify(reader, `pollResult_c9_${author}`), 403, 'başkası adına anket sonucu');
  assert.equal(await clientNotify(reader, `chapterReminder_c9_${reader}`, 'new_chapter'), 403, 'izinli türle de');
});

test('istemci Faz 4 planlı yayın önekleriyle oluşturamaz', async () => {
  for (const kind of ['newChapter', 'chapterPostponed', 'scheduleFailed']) {
    assert.equal(await clientNotify(reader, `${kind}_c9_${author}`, 'new_chapter'), 403, `${kind} başkası adına`);
    assert.equal(await clientNotify(author, `${kind}_c9_${author}`, 'new_chapter'), 403, `${kind} kendisine`);
  }
});

test('3.0.1 anında new_chapter duyurusu (rastgele kimlik) geçer', async () => {
  assert.equal(await clientNotify(author, `${runId}-announce`, 'new_chapter'), 200);
  assert.equal(await clientNotify(author, `${runId}-newChapter_c9`, 'new_chapter'), 200, 'önek yalnız başta sayılır');
});

test('3.0.1 rastgele kimlik ve v4 commentLike_ kimliği kabul (değişmedi)', async () => {
  assert.equal(await clientNotify(reader, `${runId}-random`), 200);
  assert.equal(await clientNotify(reader, `commentLike_${runId}_${reader}`), 200);
  assert.equal(await clientNotify(reader, `${runId}-chapterReminder_c9`), 200, 'önek yalnız başta sayılır');
});

test('Akış servisi (Admin SDK) yazar; alıcı okur ve okundu yapar, başkası okuyamaz', async () => {
  const id = `chapterReminder_c9_${reader}`;
  created.push(id);
  await db.doc(`notifications/${id}`).create({ userId: reader, senderId: author, type: 'chapter_reminder',
    title: 'Beklediğin bölüm yayında', message: 'x', data: { storyId: runId, chapterId: 'c9', chapterNumber: 9 },
    isRead: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  await assert.rejects(db.doc(`notifications/${id}`).create({ userId: reader }), { code: 6 }, 'ikinci yazım reddedilir');
  assert.equal(await request('GET', reader, `notifications/${id}`), 200);
  assert.equal(await request('GET', author, `notifications/${id}`), 403, 'gönderen (yazar) okuyamaz');
  assert.equal(await request('PATCH', reader, `notifications/${id}`, { fields: { isRead: { booleanValue: true } } }), 200);
});
