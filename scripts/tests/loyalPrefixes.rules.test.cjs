const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Sadık Okur (PR 4.11) bildirim kimliği yalnız Akış servisine (Admin SDK) ait:
//   loyalReader_<okur>_<hikâye>   okura: Sadık Okurlar listesine girdin (okur + hikâye başına TEK)
// Kimlik tahmin edilebilir: istemci önceden oluşturursa sunucunun createOnce'ı atlar (asıl
// bildirim hiç gitmez) ya da sahte "Sadık Okur oldun" gösterilir. Eski kurala karşı ilk test
// DÜŞER (izinli türle istemci oluşturabiliyordu), yenisinde geçer.
// `users/{uid}.showInLoyalReaders` ("Sadık Okur listelerinde görün") sahibinin yazdığı sıradan
// profil alanı; sync aynası okur. Başkası yazamaz.

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }, 'loyal-prefixes'));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `loyal${Date.now()}`;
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

async function commit(uid, write) {
  const response = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: JSON.stringify({ writes: [write] }) });
  return response.status;
}

/** İstemcinin createNotification'ı: setDoc (compact + iki serverTimestamp). */
function notify(uid, id, { to = reader, type = 'like' } = {}) {
  notices.push(id);
  return commit(uid, { update: { name: `${prefix}/notifications/${id}`, fields: {
    userId: str(to), senderId: str(uid), type: str(type), title: str('Başlık'), message: str('Metin'),
    isRead: { booleanValue: false } } }, updateTransforms: [now('createdAt'), now('updatedAt')] });
}

/** Profil alanı güncellemesi (updateDoc, tek alan). */
function setVisible(uid, owner, value) {
  return commit(uid, { update: { name: `${prefix}/users/${owner}`, fields: { showInLoyalReaders: { booleanValue: value } } },
    updateMask: { fieldPaths: ['showInLoyalReaders'] }, currentDocument: { exists: true } });
}

before(async () => {
  for (const uid of [author, reader]) await db.doc(`users/${uid}`).set({ username: uid, displayName: uid });
});
after(() => Promise.all([...notices.map(id => db.doc(`notifications/${id}`)), db.doc(`users/${author}`),
  db.doc(`users/${reader}`)].map(ref => db.recursiveDelete(ref))));

test('istemci Sadık Okur bildirim önekiyle oluşturamaz (başkasına, kendisine, izinli türle)', async () => {
  const id = `loyalReader_${reader}_story1`;
  assert.equal(await notify(author, id), 403, 'başkasına');
  assert.equal(await notify(reader, id, { to: reader }), 403, 'kendisine');
  assert.equal(await notify(author, id, { type: 'comment' }), 403, 'başka izinli türle');
});

test('rastgele ve v4 kimlikleri geçmeye devam eder; önek yalnız başta ve alt çizgiyle sayılır', async () => {
  assert.equal(await notify(author, 'Lq3kP9vTn2LmA8bRc0Zd'), 200, '3.0.1 / v4 rastgele kimlik');
  assert.equal(await notify(author, 'loyalReaderXq3kP9vTn2'), 200, 'öneke benzeyen (alt çizgi yok)');
  assert.equal(await notify(author, `storyLike_${runId}_${author}`), 200, 'v4 hikâye beğenisi');
  assert.equal(await notify(author, `${runId}_loyalReader_1`), 200, 'önek ortada');
});

test('showInLoyalReaders: sahibi yazar, başkası yazamaz', async () => {
  assert.equal(await setVisible(reader, reader, false), 200);
  assert.equal((await db.doc(`users/${reader}`).get()).get('showInLoyalReaders'), false);
  assert.equal(await setVisible(reader, reader, true), 200);
  assert.equal(await setVisible(author, reader, false), 403);
});
