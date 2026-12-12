const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Prömiyer (PR 4.8) kimlikleri yalnız Akış servisine (Admin SDK) ait; istemci önceden oluşturamaz:
//   notifications/premiereStarted_<bölüm>_<alıcı>, notifications/premiereSummary_<bölüm>_<yazar>
//   stories/{id}/comments/premiereRoot_<bölüm> (taşınan sohbetin kök yorumu)
//   stories/{id}/comments/premiere_<mesajId> (taşınan mesajlar)
// Aksi hâlde istemci kimliği önceden alıp bildirimi engeller ya da taşımayı durdurur / sahte mesaj
// ekler. 3.0.1 ve v4 istemcisi yorumu addDoc ile, bildirimi rastgele kimlikle (ya da storyLike_/
// commentLike_ önekiyle) yazar; otomatik kimlik [A-Za-z0-9]{20} alt çizgi içermez, etkilenmez.
// Taşınmış yoruma yanıt, beğeni ve sahibinin silmesi sıradan yorum gibi sürer.

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }, 'premiere-prefixes'));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `pprefix-${Date.now()}`;
const author = `${runId}-author`;
const reader = `${runId}-reader`;
const story = `stories/${runId}`;
const comments = `${story}/comments`;
const notices = [];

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

async function commit(uid, writes) {
  const response = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: JSON.stringify({ writes }) });
  return response.status;
}

/** 3.0.1 createNotification: setDoc (compact + iki serverTimestamp). */
function notify(uid, id, type = 'new_chapter') {
  notices.push(id);
  return commit(uid, [{ update: { name: name(`notifications/${id}`), fields: {
    userId: str(author), senderId: str(uid), type: str(type), title: str('Başlık'), message: str('Metin'),
    isRead: { booleanValue: false } } }, updateTransforms: [now('createdAt'), now('updatedAt')] }]);
}

/** 3.0.1 addComment: addDoc biçimi (kimlik verilen yolda), iki serverTimestamp. */
function comment(uid, id, parentId = null) {
  return commit(uid, [{ update: { name: name(`${comments}/${id}`), fields: {
    storyId: str(runId), userId: str(uid), content: str('Yorum'), likesCount: int(0), isEdited: { booleanValue: false },
    parentId: parentId ? str(parentId) : { nullValue: null }, chapterIndex: int(2), chapterId: str('c3') } },
  updateTransforms: [now('createdAt'), now('updatedAt')], currentDocument: { exists: false } }]);
}

before(async () => {
  await Promise.all([author, reader].map(uid => db.doc(`users/${uid}`).set({ username: uid.slice(-6) })));
  await db.doc(story).set({ authorId: author, title: 'Prömiyer', isPublished: true, commentsCount: 2 });
  // Sunucunun (Admin SDK) taşıdığı kök ve okurun mesajı.
  const moved = { storyId: runId, chapterId: 'c3', chapterIndex: 2, likesCount: 0, isEdited: false };
  await db.doc(`${comments}/premiereRoot_c3`).set({ ...moved, userId: author, parentId: null,
    content: 'Prömiyer sohbeti · 1 mesaj', premiereRoot: 'c3', premiereMessages: 1 });
  await db.doc(`${comments}/premiere_41`).set({ ...moved, userId: reader, parentId: 'premiereRoot_c3',
    content: 'Okurun mesajı', premiereMessageId: '41' });
});
after(() => Promise.all([story, ...[author, reader].map(uid => `users/${uid}`), ...notices.map(id => `notifications/${id}`)]
  .map(path => db.recursiveDelete(db.doc(path)))));

test('istemci prömiyer bildirim önekleriyle oluşturamaz (kendisine de, başkasına da)', async () => {
  for (const kind of ['premiereStarted', 'premiereSummary']) {
    assert.equal(await notify(reader, `${kind}_c9_${author}`), 403, `${kind} başkası adına`);
    assert.equal(await notify(author, `${kind}_c9_${author}`), 403, `${kind} kendisine`);
    assert.equal(await notify(reader, `${kind}_c9_${author}`, 'like'), 403, `${kind} başka türle`);
  }
});

test('3.0.1 ve v4 bildirim kimlikleri geçer; önek yalnız başta sayılır', async () => {
  assert.equal(await notify(reader, `${runId}abcDEF123`, 'like'), 200, 'rastgele kimlik');
  assert.equal(await notify(reader, `commentLike_premiere_41_${reader}`, 'like'), 200, 'taşınan yorumun beğeni bildirimi');
  assert.equal(await notify(reader, `storyLike_${runId}_${reader}`, 'like'), 200);
  assert.equal(await notify(author, `${runId}-premiereStarted_c9`, 'new_chapter'), 200, 'ortada önek');
});

test('istemci prömiyer yorum kimlikleriyle yorum oluşturamaz', async () => {
  assert.equal(await comment(reader, 'premiereRoot_c4'), 403, 'kök kimliğini önceden almak');
  assert.equal(await comment(author, 'premiereRoot_c4'), 403, 'yazar da (kökü yalnız sunucu yazar)');
  assert.equal(await comment(reader, 'premiere_42', 'premiereRoot_c3'), 403, 'sahte taşınmış mesaj');
});

test('3.0.1 yorumu (otomatik kimlik) ve taşınmış sohbete yanıt geçer', async () => {
  assert.equal(await comment(reader, 'Xq3kP9vTn2LmA8bRc0Zd'), 200, 'addDoc otomatik kimlik');
  assert.equal(await comment(author, 'Yq3kP9vTn2LmA8bRc0Ze', 'premiereRoot_c3'), 200, 'kök yoruma yanıt');
  assert.equal(await comment(reader, 'premiereX1', null), 200, 'alt çizgisiz benzer kimlik');
});

test('taşınmış mesaj sıradan yorum gibi: beğenilir, sahibi siler, sayaç düşer', async () => {
  const path = `${comments}/premiere_41`;
  assert.equal(await commit(author, [
    { update: { name: name(`${path}/likes/${author}`), fields: { userId: str(author) } }, updateTransforms: [now('createdAt')] },
    { update: { name: name(path), fields: {} }, updateMask: { fieldPaths: [] },
      updateTransforms: [{ fieldPath: 'likesCount', increment: int(1) }], currentDocument: { exists: true } }]), 200);
  assert.equal(await commit(author, [{ delete: name(`${path}/likes/${author}`) }]), 200);
  assert.equal(await commit(reader, [{ delete: name(path) }]), 200, 'sahibi siler');
  assert.equal(await commit(reader, [{ update: { name: name(story), fields: {} }, updateMask: { fieldPaths: [] },
    updateTransforms: [{ fieldPath: 'commentsCount', increment: int(-1) }], currentDocument: { exists: true } }]), 200);
});
