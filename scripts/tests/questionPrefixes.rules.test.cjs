const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Yazara Sor (PR 4.10) bildirim kimlikleri yalnız Akış servisine (Admin SDK) ait:
//   questionReceived_<soru>_<alıcı>   yazara yeni soru (gönderen kimliği YOK)
//   questions_<alıcı>_<YYYY-MM-DD>     günlük "N yeni soru" özeti
//   questionAnswered_<soru>_<soran>    sorana yanıt
// Kimlikler tahmin edilebilir: istemci önceden oluşturursa sunucunun createOnce'ı atlar
// (asıl bildirim hiç gitmez) ya da sahte metinli "soru" bildirimi gösterilir. Özet dokümanı
// sunucu üstüne yazar (set); istemci önceden alırsa alıcıya sahte özet kalır.
// 3.0.1/3.0.2 istemcisi bildirimi yalnız rastgele kimlikle (doc(collection), [A-Za-z0-9]{20}),
// v4 istemcisi rastgele, storyLike_ ve commentLike_ ile yazar: alt çizgili bu öneklerle çakışmaz.
// Eski kurala karşı ilk test DÜŞER (istemci oluşturabiliyordu), yenisinde geçer.

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }, 'question-prefixes'));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `qprefix${Date.now()}`;
const author = `${runId}-author`;
const reader = `${runId}-reader`;
const notices = [];

function token(uid) {
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid,
    aud: projectId, iss: `https://securetoken.google.com/${projectId}`, iat: now, exp: now + 3600,
    email_verified: true, firebase: { sign_in_provider: 'password' } })}.`;
}
const str = value => ({ stringValue: value });
const now = field => ({ fieldPath: field, setToServerValue: 'REQUEST_TIME' });

/** İstemcinin createNotification'ı: setDoc (compact + iki serverTimestamp). */
async function notify(uid, id, { to = author, type = 'like' } = {}) {
  notices.push(id);
  const response = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: JSON.stringify({ writes: [{ update: { name: `${prefix}/notifications/${id}`, fields: {
      userId: str(to), senderId: str(uid), type: str(type), title: str('Başlık'), message: str('Metin'),
      isRead: { booleanValue: false } } }, updateTransforms: [now('createdAt'), now('updatedAt')] }] }) });
  return response.status;
}

after(() => Promise.all(notices.map(id => db.recursiveDelete(db.doc(`notifications/${id}`)))));

test('istemci Yazara Sor bildirim önekleriyle oluşturamaz (başkasına, kendisine, izinli türle)', async () => {
  const ids = [`questionReceived_42_${author}`, `questions_${author}_2026-12-13`, `questionAnswered_42_${reader}`];
  for (const id of ids) {
    assert.equal(await notify(reader, id), 403, `${id} başkasına`);
    assert.equal(await notify(reader, id, { to: reader }), 403, `${id} kendisine`);
    assert.equal(await notify(reader, id, { type: 'mention' }), 403, `${id} başka izinli türle`);
  }
});

test('3.0.1 ve v4 istemci kimlikleri geçmeye devam eder; önek yalnız başta ve alt çizgiyle sayılır', async () => {
  assert.equal(await notify(reader, 'Xq3kP9vTn2LmA8bRc0Zd'), 200, '3.0.1 / v4 rastgele kimlik');
  assert.equal(await notify(reader, 'questionsXq3kP9vTn2Lm'), 200, 'öneke benzeyen rastgele kimlik (alt çizgi yok)');
  assert.equal(await notify(reader, `storyLike_${runId}_${reader}`), 200, 'v4 hikâye beğenisi');
  assert.equal(await notify(reader, `commentLike_questions_1_${reader}`), 200, 'v4 yorum beğenisi (önek ortada)');
  assert.equal(await notify(author, `${runId}_questionAnswered_1`, { to: reader, type: 'comment' }), 200, 'önek ortada');
});
