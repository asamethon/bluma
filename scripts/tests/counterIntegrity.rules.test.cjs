const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Yerel emülatör dışında çalışmaz; yalnızca bu koşunun geçici belgelerini kullanır.
const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const app = initializeApp({ projectId });
const db = getFirestore(app);
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `counters-${Date.now()}`;
const owner = `${runId}-owner`;
const stranger = `${runId}-stranger`;
const paths = [];

function token(uid) {
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid,
    aud: projectId, iss: `https://securetoken.google.com/${projectId}`, iat: now, exp: now + 3600,
    email_verified: true, firebase: { sign_in_provider: 'password' },
  })}.`;
}
const value = data => (typeof data === 'number' ? { integerValue: String(data) }
  : typeof data === 'boolean' ? { booleanValue: data } : { stringValue: data });
const fields = data => Object.fromEntries(Object.entries(data).map(([key, item]) => [key, value(item)]));

async function write(path, data, uid) {
  const response = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(uid)}` },
    body: JSON.stringify({ writes: [{ update: { name: `${prefix}/${path}`, fields: fields(data) },
      updateMask: { fieldPaths: Object.keys(data) } }] }) });
  return response.status;
}
const expectStatus = async (path, data, uid, status, message) => {
  assert.equal(await write(path, data, uid), status, message);
};

async function freshStory(data = {}) {
  const path = `stories/${runId}-${paths.length}`;
  paths.push(path);
  await db.doc(path).set({ authorId: owner, title: 'Sayaç', isPublished: true,
    likesCount: 20, commentsCount: 8, viewsCount: 100, ...data });
  return path;
}

before(() => db.doc(`users/${stranger}`).set({ username: 'yabanci', followersCount: 40 }));
after(async () => {
  await Promise.all([...paths, `users/${stranger}`].map(path => db.recursiveDelete(db.doc(path))));
  await deleteApp(app);
});

test('yabancı kullanıcı hikâyenin beğeni sayacını sıfırlayamaz', async () => {
  const path = await freshStory();
  await expectStatus(path, { likesCount: 0 }, stranger, 403);
  await expectStatus(path, { likesCount: 5 }, stranger, 403);
});

test('beğeni sayacı tek adım oynayabilir', async () => {
  const path = await freshStory();
  await db.doc(`${path}/likes/${stranger}`).set({ userId: stranger });
  await expectStatus(path, { likesCount: 21 }, stranger, 200, 'beğenme +1');
  await expectStatus(path, { likesCount: 20 }, stranger, 200, 'beğeniyi geri alma -1');
});

test('yorum sayacını yabancı toplu azaltamaz; yazar dal silerken azaltabilir', async () => {
  const path = await freshStory();
  await expectStatus(path, { commentsCount: 3 }, stranger, 403, 'yabancı toplu azaltma');
  await expectStatus(path, { commentsCount: 7 }, stranger, 200, 'yabancı tek adım -1');
  // Yazar bir yorum dalını silince sayaç birden fazla düşer.
  await expectStatus(path, { commentsCount: 2 }, owner, 200, 'yazar toplu azaltabilir');
  await expectStatus(path, { commentsCount: 50 }, owner, 403, 'yazar şişiremez');
});

test('paragraf yorumu iki sayacı birlikte, aynı yönde tek adım oynatır', async () => {
  const path = await freshStory({ paragraphCommentsCount: 2 });
  await expectStatus(path, { commentsCount: 9, paragraphCommentsCount: 3 }, stranger, 200, 'paragraf yorumu +1/+1');
  await expectStatus(path, { commentsCount: 8, paragraphCommentsCount: 2 }, stranger, 200, 'silme -1/-1');
  await expectStatus(path, { commentsCount: 9, paragraphCommentsCount: 1 }, stranger, 403, 'ters yön');
  await expectStatus(path, { paragraphCommentsCount: 0 }, stranger, 403, 'tek başına oynatma');
  await expectStatus(path, { commentsCount: 10, paragraphCommentsCount: 4 }, stranger, 403, 'iki adım');
  await expectStatus(path, { paragraphCommentsCount: 50, title: 'Yeni' }, owner, 403, 'yazar elle yazamaz');
});

test('yorum beğenisi bildirimi deterministik kimlikle bir kez yazılır', async () => {
  const path = `notifications/commentLike_${runId}_${stranger}`;
  paths.push(path);
  const notification = { userId: owner, senderId: stranger, type: 'like', title: 'Yorumun Beğenildi', message: 'm', isRead: false };
  await expectStatus(path, notification, stranger, 200, 'ilk beğeni bildirimi');
  await expectStatus(path, notification, stranger, 403, 'geri alıp tekrar beğenince ikinci yazım reddedilir');
});

test('3.0.1 istemcisi: paragraf yorumunu silerken yalnız commentsCount -1 yazar ve kabul edilir', async () => {
  const path = await freshStory({ paragraphCommentsCount: 2 });
  await expectStatus(path, { commentsCount: 7 }, stranger, 200, 'mağaza sürümünün tek sayaçlı silmesi');
  await expectStatus(path, { commentsCount: 8 }, stranger, 200, 'mağaza sürümünün tek sayaçlı yorum ekleme');
});

test('paragraphCommentsCount 0\'ın altına inmez; o zaman yalnız commentsCount düşer', async () => {
  const zero = await freshStory({ paragraphCommentsCount: 0 });
  await expectStatus(zero, { commentsCount: 7, paragraphCommentsCount: -1 }, stranger, 403, '0 → -1');
  await expectStatus(zero, { commentsCount: 7 }, stranger, 200, 'istemcinin geri düşüşü: yalnız commentsCount');
  const missing = await freshStory();
  await expectStatus(missing, { commentsCount: 7, paragraphCommentsCount: -1 }, stranger, 403, 'alan yok → -1');
  await expectStatus(missing, { commentsCount: 7 }, stranger, 200, 'sayaçtan önceki yorum silinir');
});

test('hikâye beğenisi bildirimi: deterministik kimlik bir kez; 3.0.1\'in rastgele kimliği kabul', async () => {
  const notification = { userId: owner, senderId: stranger, type: 'like', title: 'Yeni Beğeni', message: 'm', isRead: false };
  const fixed = `notifications/storyLike_${runId}_${stranger}`;
  const random = `notifications/${runId}-rastgele`;
  paths.push(fixed, random);
  await expectStatus(fixed, notification, stranger, 200, 'ilk beğeni bildirimi');
  await expectStatus(fixed, notification, stranger, 403, 'tekrar beğeni ikinci bildirim yazamaz');
  await expectStatus(random, notification, stranger, 200, 'mağaza sürümünün addDoc yazımı');
});

// İstemci sözleşmesi (notificationRepository.createNotification): bağlantı onaydan önce
// koparsa SDK aynı yazımı yeniden gönderir, ikincisi 403 olur; gönderen tek dokümanı okuyup
// yazıldığını anlar. Liste sorgusu ve başkasının bildirimi kapalı kalır (PR 3.12).
// Gönderen kendi bildirimini OKUYAMAZ: okusaydı alıcının isRead'ini görürdü. Bu yüzden
// istemci yeniden gönderim reddini doğrulamadan warn loglar (PR 3.12.1).
test('bildirim yeniden gönderimi: ikinci yazım 403, gönderen okuyamaz, yalnız alıcı okur', async () => {
  const notification = { userId: owner, senderId: stranger, type: 'like', title: 'Bölüm Beğenildi', message: 'm', isRead: false };
  const path = `notifications/${runId}-yeniden`;
  paths.push(path);
  await expectStatus(path, notification, stranger, 200, 'ilk yazım');
  await expectStatus(path, notification, stranger, 403, 'aynı yazımın tekrarı');
  const get = (uid, target = path) => fetch(`${base}/${target}`, { headers: { Authorization: `Bearer ${token(uid)}` } })
    .then(response => response.status);
  assert.equal(await get(stranger), 403, 'gönderen okuyamaz (alıcının isRead durumu gizli)');
  assert.equal(await get(owner), 200, 'alıcı okur');
  assert.equal(await get(`${runId}-third`), 403, 'üçüncü kişi okuyamaz');
  const list = await fetch(`${base}:runQuery`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(stranger)}` },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'notifications' }],
      where: { fieldFilter: { field: { fieldPath: 'senderId' }, op: 'EQUAL', value: value(stranger) } } } }) });
  assert.equal(list.status, 403, 'gönderen kendi bildirimlerini listeleyemez');
});

// İstemci sözleşmesi (paragraphComments.ts bumpParagraphCount): hiç beğeni almamış bölümde
// chapterStats yok; güncelleme not-found değil 403 döner, istemci yokluğu okuyup oluşturur.
test('chapterStats yokken paragraf sayacı: güncelleme 403, ilk anahtarla oluşturma kabul', async () => {
  const stats = `${await freshStory()}/chapterStats/ilk-bolum`;
  const key = 'a1b2c3d4e5f60718';
  const update = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(stranger)}` },
    body: JSON.stringify({ writes: [{ update: { name: `${prefix}/${stats}`, fields: { lastParagraphKey: value(key) } },
      updateMask: { fieldPaths: ['lastParagraphKey'] }, currentDocument: { exists: true },
      updateTransforms: [{ fieldPath: `paragraphCounts.${key}`, increment: value(1) }] }] }) });
  assert.equal(update.status, 403);
  const create = await fetch(`${base}:commit`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token(stranger)}` },
    body: JSON.stringify({ writes: [{ update: { name: `${prefix}/${stats}`, fields: {
      paragraphCounts: { mapValue: { fields: { [key]: value(1) } } }, lastParagraphKey: value(key) } },
    updateMask: { fieldPaths: [`paragraphCounts.${key}`, 'lastParagraphKey'] } }] }) });
  assert.equal(create.status, 200);
});

test('görüntülenme sayacı keyfi düşürülemez', async () => {
  const path = await freshStory();
  await expectStatus(path, { viewsCount: 0 }, stranger, 403);
});

test('takipçi sayacı sıfırlanamaz', async () => {
  await expectStatus(`users/${stranger}`, { followersCount: 0 }, owner, 403);
});

test('yazar kendi hikâyesinin sayaçlarını şişiremez ama içeriği düzenleyebilir', async () => {
  const path = await freshStory();
  await expectStatus(path, { likesCount: 500 }, owner, 403, 'beğeni şişirme');
  await expectStatus(path, { viewsCount: 9999 }, owner, 403, 'görüntülenme şişirme');
  await expectStatus(path, { title: 'Yeni Başlık' }, owner, 200, 'içerik düzenleme serbest');
});

test('kullanıcı kendi takipçi sayısını yazamaz, hikâye sayacı tek adım oynar', async () => {
  await expectStatus(`users/${stranger}`, { followersCount: 999 }, stranger, 403, 'takipçi şişirme');
  await expectStatus(`users/${stranger}`, { storiesCount: 1 }, stranger, 200, 'yayınlamada +1');
  await expectStatus(`users/${stranger}`, { bio: 'Merhaba' }, stranger, 200, 'profil düzenleme serbest');
});

test('yorum sahibi yorumu başkasının üstüne yıkamaz', async () => {
  const path = await freshStory();
  const comment = `${path}/comments/yorum`;
  await db.doc(comment).set({ storyId: path, userId: owner, content: 'Merhaba',
    likesCount: 0, isEdited: false });
  await expectStatus(comment, { userId: stranger }, owner, 403, 'userId değiştirilemez');
  await expectStatus(comment, { content: 'Düzeltildi', isEdited: true }, owner, 200, 'kendi metnini düzenleyebilir');
  await expectStatus(comment, { content: 'Başkasının yorumu' }, stranger, 403, 'yabancı metni değiştiremez');
});
