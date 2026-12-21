const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Gönderi etkileşim bildirimleri (FEED_NOTICES) kimliği yalnız Akış servisine (Admin SDK) ait:
//   postReply_<yanıt>_<alıcı>, postQuote_<alıntı>_<alıcı>, postMention_<gönderi>_<alıcı>,
//   postLikes_<gönderi>_<alıcı>_<tur>, postReposts_<gönderi>_<alıcı>_<tur>
// Kimlik tahmin edilebilir: istemci önceden oluşturursa sunucunun createOnce'ı atlar (asıl
// bildirim hiç gitmez). Eski kurala karşı ilk test DÜŞER (izinli türle istemci oluşturabiliyordu).

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }, 'post-notice-prefixes'));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `postnotice${Date.now()}`;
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

test('istemci gönderi bildirimi önekleriyle oluşturamaz', async () => {
  assert.equal(await notify(other, `postReply_41_${author}`, { type: 'comment' }), 403, 'yanıt');
  assert.equal(await notify(other, `postQuote_42_${author}`, { type: 'mention' }), 403, 'alıntı');
  assert.equal(await notify(other, `postMention_43_${author}`, { type: 'mention' }), 403, 'bahsetme');
  assert.equal(await notify(other, `postLikes_44_${author}_1`), 403, 'beğeni özeti');
  assert.equal(await notify(other, `postReposts_45_${author}_1`), 403, 'paylaşım özeti');
  assert.equal(await notify(author, `postLikes_46_${author}_1`, { to: author }), 403, 'kendisine');
});

test('istemci yeni türleri hiç oluşturamaz (rastgele kimlikle de)', async () => {
  for (const type of ['post_reply', 'post_quote', 'post_mention', 'post_like', 'post_repost']) {
    assert.equal(await notify(other, `${runId}${type}`, { type }), 403, type);
  }
});

test('rastgele ve benzer kimlikler geçmeye devam eder', async () => {
  assert.equal(await notify(other, 'Lq3kP9vTn2LmA8bRc0Zd'), 200, 'rastgele kimlik');
  assert.equal(await notify(other, 'postLikesXq3kP9vTn2'), 200, 'öneke benzeyen (alt çizgi yok)');
  assert.equal(await notify(other, `${runId}_postReply_1`), 200, 'önek ortada');
});

test('sunucu (Admin SDK) yazar; alıcı okur ve okundu yapar, başkası okuyamaz', async () => {
  const id = `postLikes_47_${author}_1`;
  notices.push(id);
  await db.doc(`notifications/${id}`).create({ userId: author, senderId: other, type: 'post_like',
    title: 'Yeni beğeni', message: 'X gönderini beğendi.', isRead: false, data: { postId: '47', count: 1 } });
  const read = await fetch(`${base}/notifications/${id}`, { headers: { Authorization: `Bearer ${token(author)}` } });
  assert.equal(read.status, 200);
  const stranger = await fetch(`${base}/notifications/${id}`, { headers: { Authorization: `Bearer ${token(other)}` } });
  assert.equal(stranger.status, 403);
});
