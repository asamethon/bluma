// "Şimdi yayınla" (v4 Faz 4 · 4.7 düzeltmesi): POST /v1/scheduled/:chapterId/publish-now.
// Dakikalık işin transaction'ı ve duyurusu; Firestore emülatörü ister, yoksa atlanır (README "Testler").
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { publishDueChapters } from '../services/scheduledPublish.js';
import { storyEventHooks } from '../sync/events.js';
import { storyRow } from '../sync/mappers.js';
import { seed, setupDb, startApp } from './helpers.js';
import { scheduledFixtures, waitFor } from './scheduledFixtures.js';

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT = 'demo-bluma';
const FLAGS = { feed: true, scheduledPublish: true, premiere: true };
let pool;
let firestore;
let api;
const sent = [];
const notifier = { reportResolved: async () => {}, readerNotices: async notices => { sent.push(...notices); } };
const { story, plant, docs, release } = scheduledFixtures(() => ({ pool, firestore }));

const future = () => Timestamp.fromMillis(Date.now() + 3 * 60 * 60_000);
const publishNow = (as, storyId = 's1', chapterId = 'c3') =>
  api.call('POST', `/v1/scheduled/${chapterId}/publish-now`, { as, body: { storyId } });
/** Sync'in göreceği değişiklik: releaseChapter (Hatırlat) ve prömiyer odası. */
const sync = async id => storyEventHooks(pool, { notifier }).upsert(storyRow(await story(id).get()));
const byUser = () => sent.map(notice => [notice.doc.userId, notice.doc.type]).sort();

describe('şimdi yayınla (Firestore emülatörü)', { skip: !HOST && 'FIRESTORE_EMULATOR_HOST yok' }, () => {
  before(async () => {
    pool = await setupDb();
    firestore = getFirestore(initializeApp({ projectId: PROJECT }, `now-${Date.now()}`));
    api = await startApp(pool, { notifier, flags: FLAGS, firestore: () => firestore });
    for (const id of ['yazar', 'hatirlatan', 'takipci', 'susturan', 'yabanci']) await seed.user(pool, id);
    for (const id of ['hatirlatan', 'takipci', 'susturan']) await seed.follow(pool, id, 'yazar');
  });
  after(async () => {
    await api?.close();
    await pool?.end();
  });
  beforeEach(async () => {
    sent.length = 0;
    await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
    await pool.query(`DELETE FROM stories; DELETE FROM scheduled_releases; DELETE FROM chapter_watchers;
      DELETE FROM story_mutes; DELETE FROM premieres`);
  });

  it('zamanı gelmemiş plan hemen yayında: Hatırlat diyene tek chapter_reminder, susturana hiçbir şey', async () => {
    await plant('s1', { plan: { publishAt: future(), premiere: false }, scheduled: { publishAt: future(), premiere: false } });
    await pool.query(`INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ('s1', 'c3', 'hatirlatan', 'reminder')`);
    await pool.query(`INSERT INTO story_mutes (story_id, user_id) VALUES ('s1', 'susturan')`);

    const res = await publishNow('yazar');
    assert.deepEqual([res.status, res.body], [200, { status: 'published', chapterNumber: 3 }]);
    const after = (await story('s1').get()).data();
    assert.deepEqual([after.chaptersCount, after.nextChapter], [3, null]);
    assert.deepEqual((await docs('s1', 'chapters')).map(item => item.sourceId), ['c1', 'c2', 'c3']);
    assert.equal((await story('s1').collection('scheduledChapters').doc('c3').get()).exists, false);
    assert.equal((await release('c3')).status, 'published');

    await sync('s1');
    await waitFor(() => sent.some(notice => notice.doc.type === 'new_chapter'));
    assert.deepEqual(byUser(), [['hatirlatan', 'chapter_reminder'], ['takipci', 'new_chapter']]);
  });

  it('çift çağrı idempotent: ikincisi already_published, ikinci bölüm ve bildirim yok', async () => {
    await plant('s1', { plan: { premiere: false }, scheduled: { premiere: false } });
    const [first, second] = await Promise.all([publishNow('yazar'), publishNow('yazar')]);
    assert.deepEqual([first.status, second.status], [200, 200]);
    assert.deepEqual([first.body.status, second.body.status].sort(), ['already_published', 'published']);
    await waitFor(() => sent.length > 0);
    const notices = sent.length;
    assert.deepEqual((await publishNow('yazar')).body, { status: 'already_published' });
    assert.equal((await docs('s1', 'chapters')).length, 3);
    assert.equal((await story('s1').get()).data().chaptersCount, 3);
    assert.equal((await release('c3')).status, 'published', 'tekrar çağrı kaydı bozmaz');
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.equal(sent.length, notices, 'ikinci duyuru yok');

    assert.deepEqual((await publishDueChapters({ pool, firestore, notifier })).published, 0,
      'ayna gecikse de dakikalık iş yeniden yayınlamaz');
  });

  it('yetki: başkasının planı 403, girişsiz 401, bayrak kapalı 404; plan yoksa 409', async () => {
    await plant('s1');
    assert.deepEqual([(await publishNow('yabanci')).status, (await publishNow('yabanci')).body.error], [403, 'not_author']);
    assert.equal((await publishNow(undefined)).status, 401);
    assert.equal((await story('s1').get()).data().chaptersCount, 2, 'yabancı yayınlayamadı');
    assert.equal((await publishNow('yazar', 's1', 'yok')).status, 409);
    assert.equal((await publishNow('yazar', 'yok')).status, 404);
    assert.equal((await api.call('POST', '/v1/scheduled/c3/publish-now', { as: 'yazar', body: {} })).status, 400);

    const off = await startApp(pool, { notifier, flags: { feed: true }, firestore: () => firestore });
    try {
      const res = await off.call('POST', '/v1/scheduled/c3/publish-now', { as: 'yazar', body: { storyId: 's1' } });
      assert.equal(res.status, 404);
    } finally {
      await off.close();
    }
    assert.equal(sent.length, 0);
  });

  it('prömiyerli plan: oda açılır, takipçiye premiere_started, Hatırlat diyene tek bildirim', async () => {
    await plant('s1', { plan: { publishAt: future() }, scheduled: { publishAt: future() } });
    await pool.query(`INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ('s1', 'c3', 'hatirlatan', 'reminder')`);
    assert.equal((await publishNow('yazar')).status, 200);
    const extras = (await story('s1').collection('chapterExtras').doc('c3').get()).data();
    assert.ok(extras.premiere.startsAt instanceof Timestamp);

    await sync('s1');
    const { rows } = await pool.query('SELECT chapter_id, story_id FROM premieres');
    assert.deepEqual(rows, [{ chapter_id: 'c3', story_id: 's1' }]);
    await waitFor(() => sent.some(notice => notice.doc.type === 'premiere_started'));
    assert.deepEqual(byUser(), [['hatirlatan', 'chapter_reminder'], ['susturan', 'premiere_started'],
      ['takipci', 'premiere_started']]);
  });

  it('izin listesi (4.12c): premiere_started yalnız listedekine; chapter_reminder süzülmez', async () => {
    const listed = await startApp(pool, { notifier, flags: FLAGS, firestore: () => firestore, noticeAllowlist: ['takipci'] });
    await plant('s1', { plan: { publishAt: future() }, scheduled: { publishAt: future() } });
    await pool.query(`INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ('s1', 'c3', 'hatirlatan', 'reminder')`);
    const res = await listed.call('POST', '/v1/scheduled/c3/publish-now', { as: 'yazar', body: { storyId: 's1' } });
    await listed.close();
    assert.equal(res.status, 200);
    await sync('s1');
    await waitFor(() => sent.some(notice => notice.doc.type === 'premiere_started'));
    assert.deepEqual(byUser(), [['hatirlatan', 'chapter_reminder'], ['takipci', 'premiere_started']]);
  });
});
