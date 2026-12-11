// Prömiyer kapanışında mesajların Firestore'a taşınması (PR 4.8, karar §12-4) EMÜLATÖRE karşı.
// FIRESTORE_EMULATOR_HOST yoksa atlanır (README "Testler"). Kapsam: kök yorum + yanıtlar,
// silinen mesaj taşınmaz, yarıda kesilen taşıma kaldığı yerden sürer, Firestore commit'i ile
// Postgres ilerlemesi arasında kopma olsa da sayaç şişmez, bildirim yazılmaz, çakışan kök
// kimliği taşımayı durdurur, Firestore'da olmayan hikâye atlanır.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { closeDuePremieres, moveMessages } from '../services/premiereClose.js';
import { seed, setupDb } from './helpers.js';

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
let pool;
let firestore;
const sent = [];
const notifier = { reportResolved: async () => {}, readerNotices: async notices => { sent.push(...notices); } };
const story = id => firestore.collection('stories').doc(id);
const premiereRow = async chapterId => (await pool.query('SELECT * FROM premieres WHERE chapter_id = $1', [chapterId])).rows[0];
const comments = async id => (await story(id).collection('comments').get()).docs;

/** Yayında hikâye (ayna + Firestore) ve süresi dolmuş oda; `messages` mesaj, `deleted` sıradakiler silinmiş. */
async function plant(storyId, chapterId, { messages = 60, deleted = [], firestoreStory = true } = {}) {
  await seed.story(pool, storyId, 'yazar', { chapters: ['c1', 'c2', chapterId] });
  if (firestoreStory) {
    await story(storyId).set({ authorId: 'yazar', title: 'Son Tren', isPublished: true, commentsCount: 5 });
    await story(storyId).collection('chapterStats').doc(chapterId).set({ commentsCount: 2 });
  }
  await pool.query(
    `INSERT INTO premieres (chapter_id, story_id, author_id, starts_at, ends_at)
     VALUES ($1, $2, 'yazar', now() - interval '61 minutes', now() - interval '1 minute')`, [chapterId, storyId]);
  const ids = [];
  for (let index = 0; index < messages; index += 1) {
    const user = index % 10 === 0 ? 'yazar' : `r${(index % 3) + 1}`;
    const { rows: [row] } = await pool.query(
      `INSERT INTO premiere_messages (chapter_id, user_id, body, quote_text, created_at, deleted_at)
       VALUES ($1, $2, $3, $4, now() - make_interval(mins => $5), $6) RETURNING id`,
      [chapterId, user, `mesaj ${index}`, index === 3 ? 'Kapı açıldı.' : null, 60 - index, deleted.includes(index) ? new Date() : null]);
    ids.push(String(row.id));
  }
  return ids;
}

/** `failOn`. runTransaction çağrısında hata atan Firestore (iş yarıda kesildi). */
const flaky = failOn => {
  let calls = 0;
  return { collection: name => firestore.collection(name),
    runTransaction: work => { calls += 1; return calls === failOn ? Promise.reject(new Error('ağ koptu')) : firestore.runTransaction(work); } };
};

describe('prömiyer taşıması (Firestore emülatörü)', { skip: !HOST && 'FIRESTORE_EMULATOR_HOST yok' }, () => {
  before(async () => {
    pool = await setupDb();
    // Emülatör verisi koşular arasında kalır: temiz başla.
    await fetch(`http://${HOST}/emulator/v1/projects/demo-bluma/databases/(default)/documents`, { method: 'DELETE' });
    firestore = getFirestore(initializeApp({ projectId: 'demo-bluma' }, `move-${Date.now()}`));
    for (const id of ['yazar', 'r1', 'r2', 'r3', 'baska']) await seed.user(pool, id);
  });
  after(async () => { await pool?.end(); });

  it('yarıda kesilir, kaldığı yerden sürer; silinen taşınmaz; sayaçlar tam; bildirim yok', async () => {
    const ids = await plant('s1', 'c3', { deleted: [5, 44] });
    const interrupted = moveMessages(pool, flaky(3), await premiereRow('c3'), { chunk: 20 });
    await assert.rejects(interrupted, /ağ koptu/);
    const half = await premiereRow('c3');
    assert.equal(String(half.moved_through), ids[20], 'ilk parça (20 mesaj, 5. silinmiş atlandı) kaydedildi');
    assert.equal(half.moved_at, null);
    assert.equal((await comments('s1')).length, 21, 'kök + 20 yanıt');
    assert.equal((await story('s1').get()).data().commentsCount, 5 + 21);

    // Firestore commit'i oldu ama Postgres ilerlemesi yazılamadı: baştan yeniden koşsa da çift sayım yok.
    await pool.query(`UPDATE premieres SET moved_through = 0 WHERE chapter_id = 'c3'`);
    const counts = await closeDuePremieres({ pool, firestore: () => firestore, notifier, flags: {} });
    assert.deepEqual(counts, { closed: 1, moved: 38, failed: 0 });
    const docs = await comments('s1');
    assert.equal(docs.length, 59, 'kök + 58 (60 - 2 silinmiş)');
    assert.equal((await story('s1').get()).data().commentsCount, 5 + 59);
    assert.equal((await story('s1').collection('chapterStats').doc('c3').get()).data().commentsCount, 2 + 59);
    const byId = new Map(docs.map(doc => [doc.id, doc.data()]));
    assert.ok(!byId.has(`premiere_${ids[5]}`) && !byId.has(`premiere_${ids[44]}`), 'silinen taşınmadı');
    const root = byId.get('premiereRoot_c3');
    assert.deepEqual([root.userId, root.parentId, root.content, root.chapterIndex], ['yazar', null, 'Prömiyer sohbeti · 58 mesaj', 2]);
    const quoted = byId.get(`premiere_${ids[3]}`);
    assert.deepEqual([quoted.parentId, quoted.premiereMessageId, quoted.quoteText, quoted.chapterId, quoted.content],
      ['premiereRoot_c3', ids[3], 'Kapı açıldı.', 'c3', 'mesaj 3']);
    assert.ok(byId.get(`premiere_${ids[0]}`).createdAt.toMillis() < byId.get(`premiere_${ids[59]}`).createdAt.toMillis());
    const done = await premiereRow('c3');
    assert.ok(done.closed_at && done.moved_at && done.summary.messages === 58);
    assert.equal(sent.length, 0, 'taşıma bildirim yazmaz; bayrak kapalıyken özet bildirimi de yok');

    assert.deepEqual(await closeDuePremieres({ pool, firestore: () => firestore, notifier, flags: {} }),
      { closed: 0, moved: 0, failed: 0 }, 'bitmiş oda yeniden seçilmez');
  });

  it('kök kimliği başkasının yorumundaysa taşıma durur (günlük + /health stuck)', async () => {
    await plant('s2', 'c7', { messages: 3 });
    await story('s2').collection('comments').doc('premiereRoot_c7').set({ userId: 'baska', content: 'sahte' });
    const counts = await closeDuePremieres({ pool, firestore: () => firestore, notifier, flags: { premiere: true } });
    assert.deepEqual([counts.closed, counts.failed], [1, 1]);
    assert.equal((await premiereRow('c7')).moved_at, null);
    assert.equal((await comments('s2')).length, 1);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(sent.map(notice => notice.id), ['premiereSummary_c7_yazar']);
  });

  it('Firestore\'da hikâye yoksa yazmadan geçer; mesajsız oda Firestore\'a hiç dokunmaz', async () => {
    await pool.query(`UPDATE premieres SET moved_at = now() WHERE chapter_id = 'c7'`);
    await plant('s3', 'c8', { messages: 2, firestoreStory: false });
    await plant('s4', 'c9', { messages: 0, firestoreStory: false });
    let built = 0;
    const counts = await closeDuePremieres({ pool, firestore: () => { built += 1; return firestore; }, notifier });
    assert.deepEqual(counts, { closed: 2, moved: 0, failed: 0 });
    assert.equal(built, 1, 'yalnız mesajlı oda için');
    assert.ok((await premiereRow('c8')).moved_at && (await premiereRow('c9')).moved_at);
    assert.equal((await comments('s3')).length, 0);
  });
});
