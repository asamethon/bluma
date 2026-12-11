// Yazar tarafı (v4 Faz 4, PR 4.2), Postgres kısmı: bitirme ve soundtrack uçları, anket
// revealNext/poll_locked, ertelendi bildirimi, planlıyken başka bölüm yayını, sunucu duyurusu
// (sahte Firestore), sync aynaları, sağlık ve bayrak. Firestore transaction'ı:
// scheduledPublish.test.js (emülatör).
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { runMinute } from '../jobs.js';
import { announceScheduledChapter, announcementRecipients } from '../services/chapterAnnounce.js';
import { diffStory, needsRenumber, storyEventHooks } from '../sync/events.js';
import { chapterExtrasRow, storyMuteRow, storyRow } from '../sync/mappers.js';
import { upsertRow } from '../sync/tables.js';
import { seed, setupDb, startApp } from './helpers.js';

let pool;
let api;
const sent = [];
const notifier = { reportResolved: async () => {}, readerNotices: async notices => { sent.push(...notices); } };
const SONG = { provider: 'itunes', trackId: 42, title: 'Gece Treni', artist: 'Kuzey Sesi',
  artworkUrl: 'https://is1.mzstatic.com/a.jpg', storefront: 'TR', extra: 'x' };

/** nextChapter.number düzeltmesinin çağrıldığını yakalayan sahte Firestore. */
const renumberCalls = [];
const renumberSpy = { collection: () => ({ doc: id => ({ id }) }),
  runTransaction: async work => work({ get: async ref => { renumberCalls.push([ref.id, 'c3']); return { exists: false }; } }) };

/** Firestore dokümanı taklidi (mapper'lar için). */
const fakeDoc = (id, data, parentId = null) => ({ id, data: () => data, createTime: null, updateTime: null,
  ref: { parent: { parent: parentId ? { id: parentId } : null } } });
const storyDoc = (id, data) => fakeDoc(id, { authorId: 'yazar', title: `Hikâye ${id}`, isPublished: true, ...data });

before(async () => {
  pool = await setupDb();
  api = await startApp(pool, { notifier });
  for (const id of ['yazar', 'ali', 'ece', 'mert', 'su', 'engelli', 'susturan']) await seed.user(pool, id);
  await seed.story(pool, 's1', 'yazar', { chapters: ['c1', 'c2'] });
  await seed.block(pool, 'engelli', 'yazar');
});
after(async () => { await api.close(); await pool.end(); });
beforeEach(() => { sent.length = 0; });

describe('bitirme ve soundtrack', () => {
  it('yalnız yayındaki bölüm; 6 saatte en çok +1; yazar sayılmaz', async () => {
    const finish = (as, chapterId, storyId = 's1') => api.call('POST', `/v1/chapters/${chapterId}/finish`, { as, body: { storyId } });
    assert.equal((await finish(undefined, 'c1')).status, 401);
    assert.equal((await finish('ali', 'c9')).status, 404, 'yayında olmayan bölüm');
    assert.equal((await finish('ali', 'c1', 'baska')).status, 404);
    assert.equal((await finish('engelli', 'c1')).status, 404, 'yazarla engelli');
    assert.deepEqual((await finish('ali', 'c1')).body, { finishCount: 1 });
    assert.deepEqual((await finish('ali', 'c1')).body, { finishCount: 1 }, '6 saat dolmadan artmaz');
    await pool.query(`UPDATE chapter_finishes SET last_finished_at = now() - interval '7 hours' WHERE user_id = 'ali'`);
    assert.deepEqual((await finish('ali', 'c1')).body, { finishCount: 2 });
    assert.deepEqual((await finish('yazar', 'c1')).body, { finishCount: 0 });
    const { rows } = await pool.query('SELECT user_id FROM chapter_finishes ORDER BY user_id');
    assert.deepEqual(rows.map(row => row.user_id), ['ali']);
  });

  it('soundtrack: yalnız yayındaki bölümler, sırayla; ayna şarkıyı süzer', async () => {
    await upsertRow(pool, 'chapter_extras_mirror', chapterExtrasRow(fakeDoc('c2', { song: SONG, mood: 'rain' }, 's1')));
    await upsertRow(pool, 'chapter_extras_mirror', chapterExtrasRow(fakeDoc('c1', { song: { ...SONG, trackId: 7 } }, 's1')));
    await upsertRow(pool, 'chapter_extras_mirror', chapterExtrasRow(fakeDoc('c3', { song: SONG }, 's1')));
    await upsertRow(pool, 'chapter_extras_mirror', chapterExtrasRow(fakeDoc('c4', { song: { ...SONG, trackId: -1 }, mood: 'x' }, 's1')));
    const { body } = await api.call('GET', '/v1/stories/s1/soundtrack');
    assert.deepEqual(body.songs.map(item => [item.chapterId, item.number, item.song.trackId]), [['c1', 1, 7], ['c2', 2, 42]]);
    assert.deepEqual(Object.keys(body.songs[1].song).sort(),
      ['appleMusicUrl', 'artist', 'artworkUrl', 'durationMs', 'storefront', 'title', 'trackId']);
    assert.equal(body.songs[1].song.storefront, 'tr');
    const { rows: [bad] } = await pool.query(`SELECT song, mood FROM chapter_extras_mirror WHERE chapter_id = 'c4'`);
    assert.deepEqual(bad, { song: null, mood: null }, 'bozuk şarkı ve ruh hali aynaya girmez');
    assert.equal((await api.call('GET', '/v1/stories/yok/soundtrack')).status, 404);
  });

  it('anket: revealNext saklanır, oy veren otomatik Haber ver; yayındaki bölümde poll_locked', async () => {
    const poll = { storyId: 's1', question: 'Kim?', options: ['A', 'B'], revealNext: false };
    assert.equal((await api.call('PUT', '/v1/chapters/c3/poll', { as: 'yazar', body: { ...poll, revealNext: 'evet' } })).status, 400);
    assert.equal((await api.call('PUT', '/v1/chapters/c3/poll', { as: 'yazar', body: poll })).body.revealNext, false);
    await api.call('POST', '/v1/chapters/c3/poll/vote', { as: 'ali', body: { option: 0 } });
    assert.equal((await api.call('GET', '/v1/chapters/c3/poll', { as: 'ali' })).body.notify, false);
    await pool.query(`DELETE FROM chapter_polls WHERE chapter_id = 'c3'`);
    const on = await api.call('PUT', '/v1/chapters/c3/poll', { as: 'yazar', body: { ...poll, revealNext: undefined } });
    assert.equal(on.body.revealNext, true, 'varsayılan açık');
    await api.call('POST', '/v1/chapters/c3/poll/vote', { as: 'ali', body: { option: 1 } });
    assert.equal((await api.call('GET', '/v1/chapters/c3/poll', { as: 'ali' })).body.notify, true);
    const locked = await api.call('PUT', '/v1/chapters/c1/poll', { as: 'yazar', body: poll });
    assert.deepEqual([locked.status, locked.body.error], [409, 'poll_locked']);
    await pool.query(`DELETE FROM chapter_polls; DELETE FROM chapter_watchers`);
  });
});

describe('plan iptali ve planlıyken başka bölüm', () => {
  const PLAN = { chapterId: 'c3', number: 3, title: 'Üçüncü Durak', publishAt: new Date(Date.now() + 3_600_000), premiere: true };

  it('diffStory: plan kalktı ve sayı artmadı → chapter_postponed (kart değil); sayı arttıysa değil', () => {
    const prev = storyRow(storyDoc('s1', { chaptersCount: 2, chapterIds: ['c1', 'c2'], nextChapter: PLAN }));
    const cancelled = storyRow(storyDoc('s1', { chaptersCount: 2, chapterIds: ['c1', 'c2'], nextChapter: null }));
    const published = storyRow(storyDoc('s1', { chaptersCount: 3, chapterIds: ['c1', 'c2', 'c3'], nextChapter: null }));
    assert.deepEqual(diffStory(prev, cancelled).map(event => [event.type, event.chapterId]), [['chapter_postponed', 'c3']]);
    assert.deepEqual(diffStory(prev, published).map(event => event.type), ['premiere_opened', 'new_chapter'],
      'prömiyerli plan yayında: önce oda (Hatırlat kopyası), sonra yayın');
    const legacy = storyRow(storyDoc('s1', { chaptersCount: 3, chapterIds: ['c1', 'c2'], nextChapter: PLAN }));
    assert.equal(needsRenumber(prev, legacy), true, 'eski sürüm bölüm ekledi, plan duruyor');
    assert.equal(needsRenumber(prev, prev), false);
  });

  it('planlıyken eski sürümle yayın: plan hatırlatmaları kalır, numara düzeltmesi istenir', async () => {
    const hooks = storyEventHooks(pool, { notifier, firestore: renumberSpy });
    await hooks.upsert(storyRow(storyDoc('s1', { chaptersCount: 2, chapterIds: ['c1', 'c2'], nextChapter: PLAN })));
    await upsertRow(pool, 'stories', storyRow(storyDoc('s1', { chaptersCount: 2, chapterIds: ['c1', 'c2'], nextChapter: PLAN })));
    for (const user of ['ali', 'ece', 'susturan', 'engelli']) {
      await pool.query(`INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ('s1', 'c3', $1, 'reminder')`, [user]);
    }
    const legacy = storyRow(storyDoc('s1', { chaptersCount: 3, chapterIds: ['c1', 'c2', 'x9'], nextChapter: PLAN }));
    await hooks.upsert(legacy);
    await upsertRow(pool, 'stories', legacy);
    assert.equal(sent.length, 0, 'x9 yayını plan hatırlatmalarını tüketmez');
    assert.equal((await pool.query(`SELECT count(*) AS n FROM chapter_watchers WHERE chapter_id = 'c3'`)).rows[0].n, 4);
    assert.deepEqual(renumberCalls, [['s1', 'c3']]);
  });

  it('iptal: Hatırlat diyenlere tek ertelendi; susturan da alır, engelli almaz; satırlar silinir', async () => {
    await pool.query(`INSERT INTO story_mutes (story_id, user_id) VALUES ('s1', 'susturan')`);
    const hooks = storyEventHooks(pool, { notifier });
    await hooks.upsert(storyRow(storyDoc('s1', { chaptersCount: 3, chapterIds: ['c1', 'c2', 'x9'], nextChapter: null })));
    assert.deepEqual(sent.map(notice => notice.doc.userId).sort(), ['ali', 'ece', 'susturan']);
    assert.ok(sent.every(notice => notice.doc.type === 'chapter_postponed'));
    const stamp = Math.floor(PLAN.publishAt.getTime() / 1000);
    assert.equal(sent.find(notice => notice.doc.userId === 'ali').id, `chapterPostponed_c3-${stamp}_ali`);
    assert.deepEqual(sent[0].doc.data.i18n.titleKey, 'notifications.chapterPostponedTitle');
    assert.equal((await pool.query(`SELECT count(*) AS n FROM chapter_watchers WHERE chapter_id = 'c3'`)).rows[0].n, 0);
    const { rows } = await pool.query(`SELECT count(*) AS n FROM posts WHERE event_type = 'chapter_postponed'`);
    assert.equal(rows[0].n, 0, 'ertelendi Akış kartı değil');
  });
});

describe('sunucu duyurusu (planlı yayın)', () => {
  /** stories/{id}/views sorgusu: count ≥ 2 olanlar. */
  const viewsFirestore = views => ({
    collection: () => ({ doc: () => ({ collection: () => ({
      where: (_field, _op, min) => ({ limit: max => ({ select: () => ({
        get: async () => ({ docs: Object.entries(views).filter(([, n]) => n >= min).slice(0, max).map(([id]) => ({ id })) }),
      }) }) }),
    }) }) }),
  });

  it('takipçi + okur; Hatırlat diyen, susturan, engelli ve yazar çıkar; kimlik deterministik', async () => {
    await seed.follow(pool, 'ali', 'yazar');
    await seed.follow(pool, 'susturan', 'yazar');
    await seed.follow(pool, 'engelli', 'yazar');
    const firestore = viewsFirestore({ mert: 3, su: 2, ece: 1, yazar: 3, ali: 3 });
    const count = await announceScheduledChapter({ pool, firestore, notifier }, {
      storyId: 's1', chapterId: 'c3', authorId: 'yazar', storyTitle: 'Son Tren', chapterNumber: 4, exclude: ['su'] });
    assert.equal(count, 2);
    assert.deepEqual(sent.map(notice => notice.id).sort(), ['newChapter_c3_ali', 'newChapter_c3_mert']);
    const doc = sent[0].doc;
    assert.equal(doc.type, 'new_chapter');
    assert.equal(doc.senderId, 'yazar');
    assert.equal(doc.message, 'YAZAR, "Son Tren" hikâyesine yeni bir bölüm ekledi (4. bölüm)');
    assert.deepEqual(doc.data.i18n, { titleKey: 'notifications.newChapterTitle',
      messageKey: 'notifications.newChapterMessageNumbered', params: { story: 'Son Tren', chapter: 4, author: 'YAZAR' } });
    assert.deepEqual([doc.data.chapterNumber, doc.data.storyTitle, doc.data.chapterId], [4, 'Son Tren', 'c3']);
  });

  it('alıcı sırası ve sınır istemciyle aynı', () => {
    assert.deepEqual(announcementRecipients('y', ['a', 'y', 'b', ''], ['b', 'c', 'd', 'e'], 2), ['a', 'b', 'c', 'd']);
  });
});

describe('aynalar, sağlık, bayrak', () => {
  it('storyMutes satırı yoldan çıkar', () => {
    assert.deepEqual(Object.keys(storyMuteRow(fakeDoc('s1', { createdAt: new Date(0) }, 'ali'))).sort(),
      ['created_at', 'story_id', 'user_id']);
    assert.equal(storyMuteRow(fakeDoc('s1', {})), null);
  });

  it('/health: geciken planlı bölüm yalnız bayrak açıkken sağlığı bozar', async () => {
    await pool.query(`UPDATE stories SET next_chapter_id = 'c5', next_chapter_at = now() - interval '20 minutes' WHERE id = 's1'`);
    const { body } = await api.call('GET', '/health');
    assert.deepEqual(body.scheduled, { enabled: false, overdue: 1, failed: 0 });
    assert.ok(body.sync.chapterExtras === null && body.stale.includes('storyMutes'), 'yeni kaynaklar izleniyor');
    await pool.query(`INSERT INTO scheduled_releases (chapter_id, story_id, publish_at, premiere, status, attempts)
                      SELECT 'c5', 's1', next_chapter_at, false, 'failed', 3 FROM stories WHERE id = 's1'`);
    const failed = (await api.call('GET', '/health')).body.scheduled;
    assert.deepEqual([failed.overdue, failed.failed], [0, 1], '3 denemede biten bekleyen sayılmaz');
  });

  it('dakikalık iş bayrak kapalıyken hiçbir şey yapmaz', async () => {
    let touched = false;
    const firestore = () => { touched = true; return {}; };
    assert.equal(await runMinute({ pool, notifier, firestore, flags: {} }), null);
    assert.equal(await runMinute({ pool, notifier, firestore, flags: { scheduledPublish: 'true' } }), null);
    assert.equal(touched, false);
  });
});
