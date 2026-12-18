const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Yorum sahibi, başkasının yanıtladığı ya da beğendiği KENDİ yorumunu silebilir (kural çözümü:
// mağazadaki 3.0.1 OTA'sız düzelir). 3.0.1'in silme akışı main'deki commentMutations.ts'ten
// birebir: yanıtlar sorgulanır; her yanıt ve ana yorum için AYNI ANDA (Promise.all) beğeni kayıtları
// listelenir, hepsi aynı anda silinir, sonra belge silinir; hata yutulur (0 sayılır); en sonda
// silinen her belge için ayrı commentsCount −1. Kimse başkasının yorumunu ya da başka bir yorumun
// altındakileri silemez.

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (!/^127\.0\.0\.1:\d+$/.test(host || '') || !projectId?.startsWith('demo-')) {
  throw new Error('Yerel demo Firestore emülatörü gerekir.');
}
const db = getFirestore(initializeApp({ projectId }, 'delete-cascade'));
const prefix = `projects/${projectId}/databases/(default)/documents`;
const base = `http://${host}/v1/${prefix}`;
const runId = `cascade-${Date.now()}`;
const [author, owner, fan, other] = ['author', 'owner', 'fan', 'other'].map(role => `${runId}-${role}`);
const story = `stories/${runId}`;
const comments = `${story}/comments`;

function token(uid) {
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid,
    aud: projectId, iss: `https://securetoken.google.com/${projectId}`, iat: now, exp: now + 3600,
    email_verified: true, firebase: { sign_in_provider: 'password' } })}.`;
}
const auth = uid => ({ Authorization: `Bearer ${token(uid)}`, 'Content-Type': 'application/json' });
async function commit(uid, writes) {
  return (await fetch(`${base}:commit`, { method: 'POST', headers: auth(uid), body: JSON.stringify({ writes }) })).status;
}
const remove = (uid, path) => commit(uid, [{ delete: `${prefix}/${path}` }]);
const decrement = uid => commit(uid, [{ update: { name: `${prefix}/${story}`, fields: {} }, updateMask: { fieldPaths: [] },
  updateTransforms: [{ fieldPath: 'commentsCount', increment: { integerValue: '-1' } }], currentDocument: { exists: true } }]);

/** getDocs(collection(...likes)) — istemcinin listelemesi, kendi kimliğiyle. */
async function listLikes(uid, commentPath) {
  const response = await fetch(`${base}/${commentPath}/likes?pageSize=300`, { headers: auth(uid) });
  return ((await response.json()).documents ?? []).map(item => item.name.slice(prefix.length + 1));
}
/** getDocs(query(comments, where('parentId', '==', id))) */
async function listReplies(uid, commentId) {
  const response = await fetch(`http://${host}/v1/${prefix}/${story}:runQuery`, { method: 'POST', headers: auth(uid),
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'comments' }],
      where: { fieldFilter: { field: { fieldPath: 'parentId' }, op: 'EQUAL', value: { stringValue: commentId } } } } }) });
  return (await response.json()).filter(row => row.document).map(row => row.document.name.slice(prefix.length + 1));
}

/** 3.0.1 deleteCommentDocument: beğeniler aynı anda, sonra belge; hata → 0. */
async function deleteCommentDocument301(uid, path) {
  const likes = await listLikes(uid, path);
  const statuses = await Promise.all(likes.map(like => remove(uid, like)));
  if (statuses.some(status => status !== 200)) return 0;
  return (await remove(uid, path)) === 200 ? 1 : 0;
}
/** 3.0.1 deleteComment */
async function deleteComment301(uid, commentId) {
  const replies = await listReplies(uid, commentId);
  const deleted = await Promise.all([...replies.map(path => deleteCommentDocument301(uid, path)),
    deleteCommentDocument301(uid, `${comments}/${commentId}`)]);
  const count = deleted.reduce((total, value) => total + value, 0);
  for (let index = 0; index < count; index += 1) assert.equal(await decrement(uid), 200, 'commentsCount −1');
  return count;
}

const comment = (userId, parentId = null) => ({ storyId: runId, userId, content: 'yorum', likesCount: 0,
  isEdited: false, parentId, chapterIndex: 0, chapterId: 'ch-1' });
/** Ana yorum + 2 yanıt (fan ve diğer), ana yoruma ve yanıta başkalarının beğenisi. */
async function seedThread(id) {
  const batch = db.batch();
  batch.set(db.doc(`${comments}/${id}`), { ...comment(owner), likesCount: 2 });
  batch.set(db.doc(`${comments}/${id}-r1`), { ...comment(fan, id), likesCount: 1 });
  batch.set(db.doc(`${comments}/${id}-r2`), comment(other, id));
  batch.set(db.doc(`${comments}/${id}/likes/${fan}`), { userId: fan });
  batch.set(db.doc(`${comments}/${id}/likes/${other}`), { userId: other });
  batch.set(db.doc(`${comments}/${id}-r1/likes/${other}`), { userId: other });
  await batch.commit();
}

before(async () => {
  await Promise.all([author, owner, fan, other].map(uid => db.doc(`users/${uid}`).set({ username: uid.slice(-6) })));
  await db.doc(story).set({ authorId: author, title: 'Silme', isPublished: true, likesCount: 0,
    commentsCount: 0, viewsCount: 0 });
});
after(() => Promise.all([story, ...[author, owner, fan, other].map(uid => `users/${uid}`)]
  .map(path => db.recursiveDelete(db.doc(path)))));

test('3.0.1 sırasıyla: sahibi, başkasının yanıtı ve beğenisi olan yorumunu siler; sayaç kalan belgeyle tutarlı', async () => {
  // Promise.all yarışı: ana yorum, beğenisi olan yanıttan önce silinirse yanıt artık "kimin altında"
  // olduğunu kanıtlayamaz ve reddedilir (emülatörde ~19/20). Kural bunu kapatmak için ana yorumu
  // silinmiş yanıtları herkese açmaz (yetim yanıt üst düzey yorum olarak görünür, başkasının içeriği).
  // Güvence: sahibin yorumu HER denemede silinir, beğenisiz yanıt silinir, sayaç kalanla tutarlı.
  const trials = 20;
  await db.doc(story).update({ commentsCount: 3 * trials });
  let deleted = 0;
  for (let index = 0; index < trials; index += 1) {
    await seedThread(`t${index}`);
    deleted += await deleteComment301(owner, `t${index}`);
  }
  const left = (await db.collection(comments).get()).docs.map(item => item.id);
  assert.ok(!left.some(id => /^t\d+$/.test(id)), `ana yorum kaldı: ${left.join(', ')}`);
  assert.ok(!left.some(id => id.endsWith('-r2')), `beğenisiz yanıt kaldı: ${left.join(', ')}`);
  assert.equal(deleted + left.length, 3 * trials);
  assert.equal((await db.doc(story).get()).data().commentsCount, left.length, 'sayaç kalan belge sayısı');
  console.log(`# 3.0.1 yarışı: ${left.length}/${trials} beğenili yanıt yetim kaldı`);
  await Promise.all(left.map(id => db.recursiveDelete(db.doc(`${comments}/${id}`))));
});

test('sıralı silme (v4): yanıtlar önce, ana yorum en son — hepsi silinir', async () => {
  await seedThread('s1');
  for (const path of await listReplies(owner, 's1')) assert.equal(await deleteCommentDocument301(owner, path), 1);
  assert.equal(await deleteCommentDocument301(owner, `${comments}/s1`), 1);
  assert.deepEqual((await db.collection(comments).get()).docs.map(item => item.id), []);
});

test('kimse başkasının yorumunu ya da başka bir yorumun altındakileri silemez', async () => {
  await seedThread('n1');
  await db.doc(`${comments}/n2`).set(comment(other));
  await db.doc(`${comments}/n2-r1`).set(comment(fan, 'n2'));
  await db.doc(`${comments}/n2/likes/${fan}`).set({ userId: fan });
  // Yanıt sahibi (fan) ana yorumu, kardeş yanıtı ve ana yorumun beğenilerini silemez.
  assert.equal(await remove(fan, `${comments}/n1`), 403);
  assert.equal(await remove(fan, `${comments}/n1-r2`), 403);
  assert.equal(await remove(fan, `${comments}/n1/likes/${other}`), 403);
  // owner, n1'in sahibi; n2 ve altındakiler başkasının.
  assert.equal(await remove(owner, `${comments}/n2`), 403);
  assert.equal(await remove(owner, `${comments}/n2-r1`), 403);
  assert.equal(await remove(owner, `${comments}/n2/likes/${fan}`), 403);
  // Yanıtın parentId'sini kendi yorumuna çeviremez (yanıtı yalnız sahibi düzenler, parentId değişmez).
  assert.equal(await commit(owner, [{ update: { name: `${prefix}/${comments}/n2-r1`,
    fields: { parentId: { stringValue: 'n1' } } }, updateMask: { fieldPaths: ['parentId'] } }]), 403);
  // Hikâye yazarı her şeyi silebilir (önceki gibi).
  assert.equal(await remove(author, `${comments}/n2/likes/${fan}`), 200);
});

test('eski derin zincir (4 seviye): kök sahibi soyu en derinden başlayarak siler', async () => {
  // 3.x yanıta yanıtı o yanıtın altına yazıyordu: d → d1 → d2 → d3 → d4, her halka başkasının.
  const chain = ['d', 'd1', 'd2', 'd3', 'd4'];
  const owners = [owner, fan, other, fan, other];
  const batch = db.batch();
  chain.forEach((id, index) => batch.set(db.doc(`${comments}/${id}`), comment(owners[index], chain[index - 1] ?? null)));
  batch.set(db.doc(`${comments}/d3/likes/${other}`), { userId: other });
  await batch.commit();
  // Yabancı (yazar değil, zincirde değil) hiçbir halkayı silemez.
  const stranger = `${runId}-stranger`;
  assert.equal(await remove(stranger, `${comments}/d4`), 403);
  // Zincirin ortasındaki (d1'in sahibi fan) kendi altını silebilir, kökü silemez.
  assert.equal(await remove(fan, `${comments}/d`), 403);
  // Kök sahibi: en derinden köke, beğeni kayıtları dahil.
  assert.equal(await remove(owner, `${comments}/d3/likes/${other}`), 200);
  for (const id of [...chain].reverse()) assert.equal(await remove(owner, `${comments}/${id}`), 200, id);
  assert.deepEqual((await db.collection(comments).get()).docs.map(item => item.id).filter(id => id.startsWith('d')), []);
});

test('ara halkanın sahibi kendi soyunu (torunlar dahil) silebilir', async () => {
  const batch = db.batch();
  batch.set(db.doc(`${comments}/m`), comment(owner));
  batch.set(db.doc(`${comments}/m1`), comment(fan, 'm'));
  batch.set(db.doc(`${comments}/m2`), comment(other, 'm1'));
  batch.set(db.doc(`${comments}/m3`), comment(owner, 'm2'));
  await batch.commit();
  assert.equal(await remove(fan, `${comments}/m3`), 200);
  assert.equal(await remove(fan, `${comments}/m2`), 200);
  assert.equal(await remove(fan, `${comments}/m1`), 200);
  assert.equal(await remove(fan, `${comments}/m`), 403);
  await db.recursiveDelete(db.doc(`${comments}/m`));
});
