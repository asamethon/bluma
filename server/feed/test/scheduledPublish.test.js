// Planlı yayın (v4 Faz 4, PR 4.2): Firestore transaction'ı EMÜLATÖRE karşı.
// FIRESTORE_EMULATOR_HOST yoksa atlanır. Çalıştırma (README "Testler"):
//   firebase emulators:exec --only firestore --project demo-bluma "npm test"
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { runMinute } from '../jobs.js';
import { chapterHash } from '../lib/chapterMeta.js';
import { publishDueChapters } from '../services/scheduledPublish.js';
import { renumberNextChapter } from '../services/scheduledChapterWrite.js';
import { storyEventHooks } from '../sync/events.js';
import { storyRow } from '../sync/mappers.js';
import { upsertRow } from '../sync/tables.js';
import { seed, setupDb } from './helpers.js';

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT = 'demo-bluma';
let pool;
let firestore;
const sent = [];
const notifier = { reportResolved: async () => {}, readerNotices: async notices => { sent.push(...notices); } };
const context = () => ({ pool, firestore, notifier });

const past = () => Timestamp.fromMillis(Date.now() - 60_000);
const story = id => firestore.collection('stories').doc(id);
const chapter = (id, title, content) => ({ id, title, content });
const C1 = chapter('c1', 'Gar', 'Şehrin ışıkları söndüğünde İpek pencereyi araladı.');
const C2 = chapter('c2', 'Vagon', 'Rüzgâr sararmış bir mektup getirdi.\n\nÇağrı sustu.');

async function waitFor(check, ms = 3000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('beklenen olmadı');
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}

/** Yayında `published` bölüm; planlı c3; taslakta yazarın üzerinde çalıştığı d4 (isteğe bağlı). */
async function plant(id, { published = [C1, C2], draftExtra = true, plan = {}, storyExtra = {}, scheduled = {} } = {}) {
  const ref = story(id);
  const publishAt = plan.publishAt ?? past();
  const data = {
    authorId: 'yazar', title: `Hikâye ${id}`, isPublished: true, chaptersInSubcollection: true,
    chaptersCount: published.length, chapterTitles: published.map(item => item.title),
    chapterIds: published.map(item => item.id), lastNotifiedChapterCount: published.length,
    nextChapter: { chapterId: 'c3', number: published.length + 1, title: 'Üçüncü Durak', publishAt, premiere: true, ...plan },
    ...storyExtra,
  };
  const batch = firestore.batch();
  batch.set(ref, data);
  published.forEach((item, index) => batch.set(ref.collection('chapters').doc(String(index)),
    { sourceId: item.id, title: item.title, content: item.content, order: index }));
  const draft = draftExtra ? [...published, chapter('d4', 'Taslak', 'Henüz bitmedi.')] : published;
  draft.forEach((item, index) => batch.set(ref.collection('draftChapters').doc(String(index)),
    { sourceId: item.id, title: item.title, content: item.content, order: index }));
  batch.set(ref.collection('draftChapters').doc('_meta'), { chaptersCount: draft.length });
  batch.set(ref.collection('scheduledChapters').doc('c3'), { sourceId: 'c3', title: 'Üçüncü Durak',
    content: 'Tren durdu.\n\n[[img:https://x/y.webp]]\n\nKapı açıldı.', wordCount: 4, publishAt, premiere: true,
    updatedAt: Timestamp.now(), ...scheduled });
  await batch.commit();
  // Ayna (sync'in yazacağı satır): planlı bölüm zamanı geçmiş.
  await upsertRow(pool, 'stories', storyRow(await ref.get()));
  await pool.query(`UPDATE stories SET next_chapter_at = now() - interval '1 minute' WHERE id = $1`, [id]);
}

const docs = async (id, group) => (await story(id).collection(group).get()).docs
  .filter(doc => doc.id !== '_meta').sort((a, b) => Number(a.id) - Number(b.id)).map(doc => doc.data());
const release = async chapterId => (await pool.query(
  'SELECT status, detail, attempts FROM scheduled_releases WHERE chapter_id = $1', [chapterId])).rows[0];

describe('planlı yayın (Firestore emülatörü)', { skip: !HOST && 'FIRESTORE_EMULATOR_HOST yok' }, () => {
  before(async () => {
    pool = await setupDb();
    firestore = getFirestore(initializeApp({ projectId: PROJECT }, `test-${Date.now()}`));
    for (const id of ['yazar', 'hatirlatan', 'takipci', 'susturan']) await seed.user(pool, id);
    for (const id of ['hatirlatan', 'takipci', 'susturan']) await seed.follow(pool, id, 'yazar');
  });
  after(async () => { await pool?.end(); });
  beforeEach(async () => {
    sent.length = 0;
    await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
    await pool.query('DELETE FROM stories; DELETE FROM scheduled_releases; DELETE FROM chapter_watchers; DELETE FROM story_mutes');
  });

  it('planla → yayınla → Hatırlat diyene tek chapter_reminder, takipçiye new_chapter, susturana yok', async () => {
    await plant('s1');
    await pool.query(`INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ('s1', 'c3', 'hatirlatan', 'reminder')`);
    await pool.query(`INSERT INTO story_mutes (story_id, user_id) VALUES ('s1', 'susturan')`);

    assert.deepEqual(await publishDueChapters(context()), { published: 1, skipped: 0, failed: 0, waiting: 0 });
    const after = (await story('s1').get()).data();
    assert.equal(after.nextChapter, null);
    assert.deepEqual([after.chaptersCount, after.isBook, after.lastNotifiedChapterCount], [3, true, 3]);
    assert.deepEqual(after.chapterIds, ['c1', 'c2', 'c3']);
    assert.deepEqual(after.chapterTitles, ['Gar', 'Vagon', 'Üçüncü Durak']);
    assert.deepEqual(after.chapterWordCounts, [6, 7, 4], 'medya token sayılmaz');
    assert.equal(after.chapterHashes[2], chapterHash('Tren durdu.\n\n[[img:https://x/y.webp]]\n\nKapı açıldı.'));
    const chapters = await docs('s1', 'chapters');
    assert.deepEqual(chapters.map(item => [item.sourceId, item.order]), [['c1', 0], ['c2', 1], ['c3', 2]]);
    assert.equal(chapters[2].wordCount, 4);
    const draft = await docs('s1', 'draftChapters');
    assert.deepEqual(draft.map(item => item.sourceId), ['c1', 'c2', 'c3', 'd4'], 'yazarın taslağı korunur');
    assert.equal((await story('s1').collection('draftChapters').doc('_meta').get()).data().chaptersCount, 4);
    assert.equal((await story('s1').collection('scheduledChapters').doc('c3').get()).exists, false);
    const extras = (await story('s1').collection('chapterExtras').doc('c3').get()).data();
    assert.ok(extras.premiere.startsAt instanceof Timestamp, 'prömiyer başlangıcını sunucu yazar');
    assert.deepEqual(await release('c3'), { status: 'published', detail: null, attempts: 1 });

    // Sync yayını görür → releaseChapter (Hatırlat) ; duyuruyu iş yaptı (beklenmez).
    await storyEventHooks(pool, { notifier }).upsert(storyRow(await story('s1').get()));
    await waitFor(() => sent.some(notice => notice.doc.type === 'new_chapter'));
    const byUser = sent.map(notice => [notice.doc.userId, notice.doc.type]).sort();
    assert.deepEqual(byUser, [['hatirlatan', 'chapter_reminder'], ['takipci', 'new_chapter']]);
    assert.equal(sent.find(notice => notice.doc.type === 'new_chapter').id, 'newChapter_c3_takipci');

    sent.length = 0;
    assert.equal((await publishDueChapters(context())).published, 0, 'ayna gecikse de ikinci kez yayınlanmaz');
  });

  it('iptal edilmiş plan → skipped, 5 dk tekrar seçilmez; Firestore zamanı gelmediyse bekler', async () => {
    await plant('s2');
    await story('s2').update({ nextChapter: null });
    await story('s2').collection('scheduledChapters').doc('c3').delete();
    assert.equal((await publishDueChapters(context())).skipped, 1);
    assert.deepEqual(await release('c3'), { status: 'skipped', detail: 'plan_changed', attempts: 1 });
    assert.deepEqual(await publishDueChapters(context()), { published: 0, skipped: 0, failed: 0, waiting: 0 });

    await pool.query('DELETE FROM scheduled_releases');
    await plant('s3', { plan: { publishAt: Timestamp.fromMillis(Date.now() + 600_000) } });
    await pool.query(`DELETE FROM stories WHERE id = 's2'`);
    assert.equal((await publishDueChapters(context())).waiting, 1, 'ayna önde, Firestore planı ileri aldı');
    assert.equal(await release('c3'), undefined);
    assert.equal((await story('s3').get()).data().chaptersCount, 2);
  });

  it('"Şimdi yayınla" ile aynı anda: tek yayın, ikinci bölüm yok', async () => {
    await plant('s4', { draftExtra: false });
    const ref = story('s4');
    const publishNow = () => firestore.runTransaction(async tx => {
      const scheduled = await tx.get(ref.collection('scheduledChapters').doc('c3'));
      if (!scheduled.exists) return 'kaybetti';
      tx.set(ref.collection('chapters').doc('2'), { sourceId: 'c3', title: 'Üçüncü Durak', content: 'istemci', order: 2 });
      tx.update(ref, { nextChapter: null, chaptersCount: 3, chapterIds: ['c1', 'c2', 'c3'] });
      tx.delete(scheduled.ref);
      return 'kazandı';
    });
    const [job, client] = await Promise.all([publishDueChapters(context()), publishNow()]);
    const chapters = await docs('s4', 'chapters');
    assert.equal(chapters.length, 3);
    assert.equal((await ref.get()).data().chaptersCount, 3);
    assert.equal(job.published + (client === 'kazandı' ? 1 : 0), 1, JSON.stringify({ job, client }));
    if (client === 'kazandı') {
      // Kaybeden iş ya o turda skipped yazar ya da transaction düşer (failed, 1. deneme) ve sonraki
      // turda plan değişmiş görür: ikisinde de ikinci bölüm yazılmaz, sonuç skipped.
      await publishDueChapters(context());
      assert.equal((await release('c3')).status, 'skipped');
      assert.equal((await docs('s4', 'chapters')).length, 3);
    }
  });

  it('yazar planlıyken eski sürümle başka bölüm yayınladı: numara düzelir, n = o anki chaptersCount', async () => {
    await plant('s5');
    const legacy = chapter('x9', 'Ara bölüm', 'Eski sürümden.');
    // 3.0.x editörü: taslaktaki bölümleri chapters/'a yazar, nextChapter'a dokunmaz.
    await story('s5').collection('chapters').doc('2').set({ sourceId: 'x9', title: legacy.title, content: legacy.content, order: 2 });
    await story('s5').update({ chaptersCount: 3, chapterTitles: ['Gar', 'Vagon', 'Ara bölüm'] });
    assert.equal(await renumberNextChapter(firestore, 's5', 'c3'), true);
    assert.equal((await story('s5').get()).data().nextChapter.number, 4);
    assert.equal(await renumberNextChapter(firestore, 's5', 'c3'), false, 'ikinci kez yazmaz');

    await pool.query(`INSERT INTO follows (follower_id, followee_id) VALUES ('hatirlatan', 'takipci')`);
    assert.equal((await publishDueChapters(context())).published, 1);
    const after = (await story('s5').get()).data();
    assert.deepEqual(after.chapterIds, ['c1', 'c2', 'x9', 'c3']);
    assert.equal(after.chaptersCount, 4);
    assert.equal((await docs('s5', 'chapters'))[3].sourceId, 'c3');
    await waitFor(() => sent.length > 0);
    assert.equal(sent[0].doc.data.chapterNumber, 4);
  });

  it('kalıcı hata: 3 deneme sayılır, yazara tek schedule_failed; geçici hata turda bir artar', async () => {
    await plant('s6', { storyExtra: { chaptersInSubcollection: false } });
    assert.equal((await publishDueChapters(context())).failed, 1);
    assert.deepEqual(await release('c3'), { status: 'failed', detail: 'legacy_content', attempts: 3 });
    assert.deepEqual(sent.map(notice => [notice.doc.userId, notice.doc.type]), [['yazar', 'schedule_failed']]);
    assert.match(sent[0].id, /^scheduleFailed_c3-\d+_yazar$/);
    assert.equal((await publishDueChapters(context())).failed, 0, 'durur, her dakika denemez');

    sent.length = 0;
    await pool.query('DELETE FROM scheduled_releases');
    await pool.query(`DELETE FROM stories`);
    await plant('s7', { storyExtra: { chaptersCount: 5 } });
    for (const attempt of [1, 2, 3]) {
      await publishDueChapters(context());
      assert.equal((await release('c3')).attempts, attempt);
    }
    assert.equal(sent.length, 1, 'üçüncü denemede tek bildirim');
    assert.equal((await publishDueChapters(context())).failed, 0);
  });

  it('bayrak kapalıyken dakikalık iş hiçbir şey yayınlamaz; açılınca yayınlar', async () => {
    await plant('s8');
    const job = { pool, notifier, firestore: () => firestore };
    assert.equal(await runMinute({ ...job, flags: {} }), null);
    assert.equal((await story('s8').get()).data().chaptersCount, 2);
    assert.equal((await runMinute({ ...job, flags: { scheduledPublish: true } })).published, 1);
    assert.equal((await story('s8').get()).data().chaptersCount, 3);
  });
});
