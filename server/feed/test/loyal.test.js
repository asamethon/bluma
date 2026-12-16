// Sadık Okur (v4 Faz 4, PR 4.11): gecelik sıralama, dışarıda kalanlar (gizli, listelerde
// görünmek istemeyen, engelli, yazar, yetişkin hikâye), dolum gecesi bildirimsiz, sonraki
// gecelerde giriş başına tek bildirim, uçlar (liste + izleyici durumu, rozetler), hesap silme.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { msUntilIstanbul } from '../jobs.js';
import { purgeUser } from '../services/accountPurge.js';
import { runLoyalNight } from '../services/loyalRanking.js';
import { userRow } from '../sync/mappers.js';
import { seed, setupDb, startApp } from './helpers.js';

const CHAPTERS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
const sent = [];
let failNext = false;
const notifier = {
  reportResolved: async () => {}, questionNotices: async () => {},
  readerNotices: async list => {
    if (failNext) { failNext = false; return { created: 0, skipped: 0, failed: list.length }; }
    const fresh = list.filter(item => !sent.some(old => old.id === item.id));
    sent.push(...fresh);
    return { created: fresh.length, skipped: list.length - fresh.length, failed: 0 };
  },
};
const ON = { feed: true, loyalReaders: true };

describe('Sadık Okur', () => {
  let pool;
  let api;
  let call;
  const night = (flags = ON) => runLoyalNight({ pool, notifier, flags });
  const finish = async (story, user, count, times = 1) => {
    for (const chapter of CHAPTERS.slice(0, count)) {
      await pool.query(
        `INSERT INTO chapter_finishes (story_id, chapter_id, user_id, finish_count) VALUES ($1, $2, $3, $4)
         ON CONFLICT (chapter_id, user_id) DO UPDATE SET finish_count = EXCLUDED.finish_count`,
        [story, story === 's1' ? chapter : `${story}-${chapter}`, user, times]);
    }
  };
  const list = async story => (await pool.query(
    'SELECT user_id, rank, chapters, rereads FROM loyal_readers WHERE story_id = $1 ORDER BY rank', [story])).rows;

  before(async () => {
    pool = await setupDb();
    api = await startApp(pool, { notifier, flags: ON });
    call = api.call;
    for (const id of ['yazar', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'az', 'engelli', 'misafir']) await seed.user(pool, id);
    await seed.user(pool, 'gizli', { private: true });
    await seed.user(pool, 'kapali', { loyalVisible: false });
    await seed.story(pool, 's1', 'yazar', { chapters: CHAPTERS });
    await seed.story(pool, 's2', 'yazar', { chapters: CHAPTERS.map(c => `s2-${c}`), adult: true });
    await seed.block(pool, 'yazar', 'engelli');
    // r1 6 bölüm + yeniden okuma, r2 6, r3 5, r4 4, r5 4 (r4'ten sonra), r6 3; az 2 bölüm (eşik altı).
    await finish('s1', 'r1', 6, 2);
    await finish('s1', 'r2', 6);
    await finish('s1', 'r3', 5);
    await finish('s1', 'r4', 4);
    await finish('s1', 'r5', 4);
    await pool.query("UPDATE chapter_finishes SET first_finished_at = now() + interval '1 minute' WHERE user_id = 'r5'");
    await finish('s1', 'r6', 3);
    await finish('s1', 'az', 2);
    for (const id of ['gizli', 'kapali', 'engelli', 'yazar']) await finish('s1', id, 6, 3);
    await finish('s2', 'r1', 6);
    await finish('s2', 'r2', 6);
    // Yayından kalkmış bölüm sayılmaz.
    await pool.query("INSERT INTO chapter_finishes (story_id, chapter_id, user_id) VALUES ('s1', 'silinen', 'r6')");
  });
  after(async () => { await api.close(); await pool.end(); });

  it('ilk gece: sıralama doğru, dışarıda kalanlar yok, yetişkin hikâyede liste yok, bildirim yok', async () => {
    const result = await night();
    assert.equal(result.silent, true);
    assert.equal(result.notified, 0);
    assert.equal(sent.length, 0);
    assert.deepEqual(await list('s1'), [
      { user_id: 'r1', rank: 1, chapters: 6, rereads: 6 },
      { user_id: 'r2', rank: 2, chapters: 6, rereads: 0 },
      { user_id: 'r3', rank: 3, chapters: 5, rereads: 0 },
      { user_id: 'r4', rank: 4, chapters: 4, rereads: 0 },
      { user_id: 'r5', rank: 5, chapters: 4, rereads: 0 },
    ]);
    assert.deepEqual(await list('s2'), []);
    const { rows: [badges] } = await pool.query("SELECT count(*) AS n FROM reader_badges WHERE kind = 'loyal_reader'");
    assert.equal(badges.n, 5);
    const { rows: [state] } = await pool.query('SELECT silent_next FROM loyal_job_state');
    assert.equal(state.silent_next, false);
  });

  it('uç: liste, misafirde me yok; listedekine sırası, dışarıdakine kalan bölüm', async () => {
    const guest = await call('GET', '/v1/stories/s1/loyal-readers');
    assert.equal(guest.status, 200);
    assert.deepEqual(guest.body.readers.map(r => [r.user.id, r.rank, r.chapters, r.rereads]),
      [['r1', 1, 6, 6], ['r2', 2, 6, 0], ['r3', 3, 5, 0], ['r4', 4, 4, 0], ['r5', 5, 4, 0]]);
    assert.equal(guest.body.me, undefined);
    assert.deepEqual((await call('GET', '/v1/stories/s1/loyal-readers', { as: 'r3' })).body.me,
      { rank: 3, toGo: 0, listed: true });
    assert.deepEqual((await call('GET', '/v1/stories/s1/loyal-readers', { as: 'r6' })).body.me,
      { rank: 6, toGo: 2, listed: false }, '3 bölüm; 5. sıradakini (4) geçmek için 2 daha');
    assert.deepEqual((await call('GET', '/v1/stories/s1/loyal-readers', { as: 'az' })).body.me,
      { rank: 7, toGo: 3, listed: false });
    assert.equal((await call('GET', '/v1/stories/s1/loyal-readers', { as: 'gizli' })).body.me, undefined);
    assert.equal((await call('GET', '/v1/stories/s1/loyal-readers', { as: 'misafir' })).body.me, undefined);
    assert.deepEqual((await call('GET', '/v1/stories/s2/loyal-readers', { as: 'r1' })).body, { readers: [] });
    assert.equal((await call('GET', '/v1/stories/yok/loyal-readers')).status, 404);
  });

  it('uç: engellenen izleyici listede o kişiyi görmez; bayrak kapalıyken 404', async () => {
    await seed.block(pool, 'misafir', 'r2');
    const seen = (await call('GET', '/v1/stories/s1/loyal-readers', { as: 'misafir' })).body.readers.map(r => r.user.id);
    assert.deepEqual(seen, ['r1', 'r3', 'r4', 'r5']);
    const off = await startApp(pool, { notifier });
    assert.deepEqual((await off.call('GET', '/v1/stories/s1/loyal-readers')).body, { error: 'loyal_readers_disabled' });
    assert.equal((await off.call('GET', '/v1/users/r1/badges')).status, 404);
    await off.close();
  });

  it('ikinci gece: yeni giren TEK bildirim alır, düşen listeden çıkar; üçüncü gece bildirim yok', async () => {
    await finish('s1', 'r6', 6);
    const second = await night();
    assert.equal(second.silent, false);
    assert.equal(second.entered, 1);
    assert.equal(second.dropped, 1);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].id, 'loyalReader_r6_s1');
    assert.equal(sent[0].doc.type, 'loyal_reader');
    assert.equal(sent[0].doc.userId, 'r6');
    assert.equal(sent[0].doc.data.storyId, 's1');
    assert.equal(sent[0].doc.data.rank, 3);
    assert.deepEqual((await list('s1')).map(row => row.user_id), ['r1', 'r2', 'r6', 'r3', 'r4']);
    const third = await night();
    assert.equal(third.entered, 0);
    assert.equal(third.notified, 0);
    assert.equal(sent.length, 1);
  });

  it('bildirim yazılamazsa ertesi gece yeniden denenir; düşüp yeniden giren ikinci bildirim almaz', async () => {
    await finish('s1', 'r7', 6, 4);
    failNext = true;
    assert.equal((await night()).notified, 0);
    assert.equal(sent.length, 1);
    assert.equal((await night()).notified, 1);
    assert.equal(sent.at(-1).id, 'loyalReader_r7_s1');
    await pool.query("UPDATE users SET private_account = true WHERE id = 'r6'");
    await night();
    assert.equal((await list('s1')).some(row => row.user_id === 'r6'), false);
    await pool.query("UPDATE users SET private_account = false WHERE id = 'r6'");
    await night();
    assert.equal(sent.filter(item => item.id === 'loyalReader_r6_s1').length, 1);
  });

  it('bayrak kapalı gecede giren bildirim almaz, sonradan da almaz', async () => {
    await pool.query("UPDATE users SET show_in_loyal_readers = false WHERE id = 'r7'");
    await finish('s1', 'r3', 6);
    const before = sent.length;
    const offNight = await night({ feed: true });
    assert.equal(offNight.notified, 0);
    assert.ok(offNight.entered >= 1);
    const { rows: [pending] } = await pool.query('SELECT count(*) AS n FROM loyal_readers WHERE NOT announced');
    assert.equal(pending.n, 0, 'bayrak kapalıyken giren duyurulmuş sayılır');
    await night();
    assert.equal(sent.length, before);
    assert.equal((await list('s1')).some(row => row.user_id === 'r7'), false, 'listelerde görünmeyi kapattı');
  });

  it('rozetler: güncel Sadık Okur sırası ve İlk okurlardan; düşenin eski rozeti görünmez', async () => {
    await pool.query(`INSERT INTO reader_badges (user_id, kind, story_id, chapter_id, rank)
                      VALUES ('r1', 'first_reader', 's1', 'c6', 2), ('r1', 'first_reader', 's2', 's2-c1', 1)`);
    const { body } = await call('GET', '/v1/users/r1/badges');
    assert.deepEqual(body.badges.map(b => [b.kind, b.story.id, b.rank, b.chapterId]),
      [['loyal_reader', 's1', 1, undefined], ['first_reader', 's1', 2, 'c6']], 'yetişkin hikâyenin rozeti yok');
    const { rows } = await pool.query("SELECT 1 FROM reader_badges WHERE user_id = 'r7' AND kind = 'loyal_reader'");
    assert.equal(rows.length, 1, 'rozet izi kalır');
    assert.deepEqual((await call('GET', '/v1/users/r7/badges')).body, { badges: [] });
    await pool.query("UPDATE users SET private_account = true WHERE id = 'r1'");
    assert.deepEqual((await call('GET', '/v1/users/r1/badges', { as: 'r2' })).body, { badges: [] });
    await pool.query("UPDATE users SET private_account = false WHERE id = 'r1'");
  });

  it('hesap silme: bitişler, sıra ve rozetler gider; sonraki gece liste kapanır', async () => {
    await purgeUser(pool, 'r1');
    for (const table of ['chapter_finishes', 'loyal_readers', 'reader_badges']) {
      const { rows: [row] } = await pool.query(`SELECT count(*) AS n FROM ${table} WHERE user_id = 'r1'`);
      assert.equal(row.n, 0, table);
    }
    await night();
    assert.deepEqual((await list('s1')).map(row => [row.user_id, row.rank]),
      [['r2', 1], ['r6', 2], ['r3', 3], ['r4', 4], ['r5', 5]]);
  });

  it('sync aynası ve zamanlama', () => {
    const doc = data => ({ id: 'u1', data: () => data, createTime: null, ref: { parent: { parent: null } } });
    assert.equal(userRow(doc({})).show_in_loyal_readers, true);
    assert.equal(userRow(doc({ showInLoyalReaders: false })).show_in_loyal_readers, false);
    const at = new Date('2026-12-16T00:29:00Z'); // İstanbul 03:29
    assert.equal(msUntilIstanbul(3, 30, at), 60_000);
    assert.equal(msUntilIstanbul(3, 30, new Date('2026-12-16T00:30:00Z')), 24 * 3600_000);
  });
});
