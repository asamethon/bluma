const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Mağazadaki 3.0.1'in (main, build 29) yazımları, BİRE BİR gönderdiği biçimde, v4 kurallarına karşı.
// legacyClient301.rules.test.cjs sayaç yollarını kapsar; bu dosya kalan akışları ekler:
//   lib/likeToggle.ts toggleLikeState  → hikâye beğenisi (kayıt + users/{uid}/likedStories + sayaç),
//                                        yorum beğenisi (transaction.update ile sayaç), geri alma
//   notificationRepository.createNotification → rastgele kimlikli setDoc (compact + iki serverTimestamp)
//   commentMutations.deleteComment     → yanıtlar + beğeni kayıtları + yorum silinir, sonra her
//                                        belge için ayrı commentsCount −1 (paragraphCommentsCount'a dokunmaz)
// Hepsi kabul edilmeli: v4 kural deploy'u mağazadaki kullanıcıları kırmamalı.

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }, 'legacy-writes'));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `legacyw-${Date.now()}`;
const author = `${runId}-author`;
const reader = `${runId}-reader`;
const fan = `${runId}-fan`;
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
const map = fields => ({ mapValue: { fields } });
const name = path => `${prefix}/${path}`;
const now = field => ({ fieldPath: field, setToServerValue: 'REQUEST_TIME' });
const bump = (field, by) => ({ fieldPath: field, increment: int(by) });

const W = {
  /** transaction.set(ref, { ...data, createdAt: serverTimestamp() }) */
  setWithTime: (path, fields) => ({ update: { name: name(path), fields }, updateTransforms: [now('createdAt')] }),
  /** transaction.update(ref, { field: increment(d) }) / updateDoc */
  updateBump: (path, field, by) => ({ update: { name: name(path), fields: {} }, updateMask: { fieldPaths: [] },
    updateTransforms: [bump(field, by)], currentDocument: { exists: true } }),
  remove: path => ({ delete: name(path) }),
};

async function commit(uid, writes) {
  const response = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: JSON.stringify({ writes }) });
  return response.status;
}

const comments = `${story}/comments`;
before(async () => {
  await Promise.all([author, reader, fan].map(uid => db.doc(`users/${uid}`).set({ username: uid.slice(-6) })));
  await db.doc(story).set({ authorId: author, title: 'Eski istemci', isPublished: true,
    likesCount: 0, commentsCount: 3, paragraphCommentsCount: 0, viewsCount: 0 });
  const comment = { storyId: runId, content: 'Eski yorum', likesCount: 0, isEdited: false, chapterIndex: 0,
    chapterId: 'ch-1', paragraphKey: 'a1b2c3d4e5f60718', paragraphOrder: 1 };
  await db.doc(`${comments}/c1`).set({ ...comment, userId: reader, parentId: null });
  await db.doc(`${comments}/c1-r1`).set({ ...comment, userId: fan, parentId: 'c1' });
  await db.doc(`${comments}/c2`).set({ ...comment, userId: reader, parentId: null });
});
after(() => Promise.all([story, ...[author, reader, fan].map(uid => `users/${uid}`)]
  .map(path => db.recursiveDelete(db.doc(path)))));

test('hikâye beğenisi: 3.0.1 transaction (kayıt + likedStories + sayaç), geri al, tekrar beğen', async () => {
  const like = [W.setWithTime(`${story}/likes/${reader}`, { userId: str(reader) }),
    W.setWithTime(`users/${reader}/likedStories/${runId}`, { storyId: str(runId) }),
    W.updateBump(story, 'likesCount', 1)];
  const unlike = [W.remove(`${story}/likes/${reader}`), W.remove(`users/${reader}/likedStories/${runId}`),
    W.updateBump(story, 'likesCount', -1)];
  assert.equal(await commit(reader, like), 200);
  assert.equal(await commit(reader, unlike), 200);
  assert.equal(await commit(reader, like), 200);
  assert.equal((await db.doc(story).get()).data().likesCount, 1);
});

test('beğeni bildirimi: 3.0.1 rastgele kimlikle iki kez yazar, ikisi de kabul (yeni istemci tekilleştirir)', async () => {
  const notification = id => ({ update: { name: name(`notifications/${runId}-${id}`), fields: {
    userId: str(author), senderId: str(reader), type: str('like'), title: str('Yeni beğeni'),
    message: str('okur hikâyeni beğendi'), isRead: { booleanValue: false },
    data: map({ storyId: str(runId), storyTitle: str('Eski istemci'), i18n: map({
      titleKey: str('notifications.newLikeTitle'), messageKey: str('notifications.storyLikedMessage'),
      params: map({ name: str('okur'), story: str('Eski istemci') }) }) }) } },
  updateTransforms: [now('createdAt'), now('updatedAt')] });
  assert.equal(await commit(reader, [notification('a')]), 200);
  assert.equal(await commit(reader, [notification('b')]), 200);
  await Promise.all(['a', 'b'].map(id => db.doc(`notifications/${runId}-${id}`).delete()));
});

test('yorum beğenisi: 3.0.1 transaction.update ile beğen, geri al (paragraf yorumunda da)', async () => {
  const path = `${comments}/c1`;
  assert.equal(await commit(fan, [W.setWithTime(`${path}/likes/${fan}`, { userId: str(fan) }),
    W.updateBump(path, 'likesCount', 1)]), 200);
  assert.equal(await commit(author, [W.setWithTime(`${path}/likes/${author}`, { userId: str(author) }),
    W.updateBump(path, 'likesCount', 1)]), 200);
  assert.equal(await commit(author, [W.remove(`${path}/likes/${author}`), W.updateBump(path, 'likesCount', -1)]), 200);
});

test('yorum silme: sayaçsız eski paragraf yorumu silinir, belge başına commentsCount −1, paragraf sayacı 0\'da', async () => {
  // c2: yalnız sahibinin beğendiği yorum (3.0.1 önce beğeni kayıtlarını, sonra yorumu siler).
  assert.equal(await commit(reader, [W.setWithTime(`${comments}/c2/likes/${reader}`, { userId: str(reader) }),
    W.updateBump(`${comments}/c2`, 'likesCount', 1)]), 200);
  assert.equal(await commit(reader, [W.remove(`${comments}/c2/likes/${reader}`)]), 200);
  assert.equal(await commit(reader, [W.remove(`${comments}/c2`)]), 200);
  assert.equal(await commit(reader, [W.updateBump(story, 'commentsCount', -1)]), 200);
  const data = (await db.doc(story).get()).data();
  assert.equal(data.commentsCount, 2);
  assert.equal(data.paragraphCommentsCount, 0);
});

// ÖNCEDEN DE BÖYLEYDİ (main kuralları aynı): yorum sahibi başkasının yanıtını ya da beğeni kaydını
// silemez; 3.0.1 ve v4 bu hatayı yutar, yorum yerinde kalır, sayaç düşmez. Kural değişirse bu test
// bilerek güncellenmeli (ayrı iş: yorum sahibine alt beğenileri silme izni).
test('yorum silme: başkasının yanıtı/beğenisi olan yorum — önceki kuralla aynı, sahibi silemez', async () => {
  // c1'de fan'ın beğenisi üçüncü testten duruyor.
  assert.equal(await commit(reader, [W.remove(`${comments}/c1-r1`)]), 403);
  assert.equal(await commit(reader, [W.remove(`${comments}/c1/likes/${fan}`)]), 403);
  assert.equal(await commit(author, [W.remove(`${comments}/c1/likes/${fan}`)]), 200, 'hikâye yazarı silebilir');
});
