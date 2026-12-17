const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Dönüm noktası (PR 4.12) bildirim kimliği yalnız Akış servisine (Admin SDK) ait:
//   milestone_<yazar>_<tür>_<eşik>[_<hikâye>]   yazara: hikâyen 100 okura ulaştı, ilk 10 takipçin…
// Kimlik tahmin edilebilir: istemci önceden oluşturursa sunucunun createOnce'ı atlar (asıl
// kutlama hiç gitmez) ya da başkasına sahte "Hikâyen 1.000 okura ulaştı" gösterilir. Eski kurala
// karşı ilk test DÜŞER (izinli türle istemci oluşturabiliyordu), yenisinde geçer.

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }, 'milestone-prefixes'));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `milestone${Date.now()}`;
const author = `${runId}-author`;
const other = `${runId}-other`;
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

before(async () => {
  for (const uid of [author, other]) await db.doc(`users/${uid}`).set({ username: uid, displayName: uid });
});
after(() => Promise.all([...notices.map(id => db.doc(`notifications/${id}`)), db.doc(`users/${author}`),
  db.doc(`users/${other}`)].map(ref => db.recursiveDelete(ref))));

test('istemci dönüm noktası önekiyle oluşturamaz (başkasına, kendisine, izinli türle)', async () => {
  assert.equal(await notify(other, `milestone_${author}_readers_100_story1`), 403, 'başkasına, hikâye');
  assert.equal(await notify(other, `milestone_${author}_followers_10`), 403, 'başkasına, takipçi');
  assert.equal(await notify(author, `milestone_${author}_chapters_10_story1`, { to: author }), 403, 'kendisine');
  assert.equal(await notify(other, `milestone_${author}_readers_10_s2`, { type: 'comment' }), 403, 'başka izinli türle');
});

test('rastgele ve v4 kimlikleri geçmeye devam eder; önek yalnız başta ve alt çizgiyle sayılır', async () => {
  assert.equal(await notify(other, 'Lq3kP9vTn2LmA8bRc0Zd'), 200, '3.0.1 / v4 rastgele kimlik');
  assert.equal(await notify(other, 'milestoneXq3kP9vTn2'), 200, 'öneke benzeyen (alt çizgi yok)');
  assert.equal(await notify(other, `milestones_${runId}`), 200, 'çoğul (başka önek)');
  assert.equal(await notify(other, `${runId}_milestone_1`), 200, 'önek ortada');
});

test('sunucu (Admin SDK) yazar; alıcı okur ve okundu yapar', async () => {
  const id = `milestone_${author}_followers_10`;
  notices.push(id);
  await db.doc(`notifications/${id}`).create({ userId: author, senderId: author, type: 'milestone',
    title: 'İlk 10 takipçin', message: 'Artık 10 kişi seni takip ediyor.', isRead: false, data: { metric: 'followers', value: 10 } });
  const response = await fetch(`${base}/notifications/${id}`, { headers: { Authorization: `Bearer ${token(author)}` } });
  assert.equal(response.status, 200);
  const stranger = await fetch(`${base}/notifications/${id}`, { headers: { Authorization: `Bearer ${token(other)}` } });
  assert.equal(stranger.status, 403);
});
