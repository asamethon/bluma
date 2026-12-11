// Okuyucu uçları (v4 Faz 3): anket, sonraki bölüm/hatırlatma, şu an okuyor,
// yayında ve 30 günde kişi başına tek bildirim.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { closeExpiredPolls } from '../services/chapterRelease.js';
import { storyEventHooks } from '../sync/events.js';
import { storyRow } from '../sync/mappers.js';
import { cleanupPresence } from '../jobs.js';
import { seed, setupDb, startApp } from './helpers.js';

let pool;
let api;

const POLL = { storyId: 's1', question: 'Mira kapıyı açmalı mı?', options: ['Açsın', 'Beklesin', 'Kaçsın'] };

/** Gönderilen bildirimleri toplayan sahte bildirimci. */
const sent = [];
const sentIds = [];
const notifier = {
  reportResolved: async () => {},
  readerNotices: async notices => {
    sentIds.push(...notices.map(notice => notice.id));
    sent.push(...notices.map(notice => notice.doc));
  },
};

before(async () => {
  pool = await setupDb();
  api = await startApp(pool, { notifier });
  for (const id of ['yazar', 'ali', 'ece', 'mert', 'su', 'baran', 'engelli']) await seed.user(pool, id);
  // c2 henüz yayında değil: anket yalnız yayınlanmamış bölüme kurulur (Faz 4, poll_locked).
  await seed.story(pool, 's1', 'yazar', { chapters: ['c1'] });
  await seed.story(pool, 'gizli', 'yazar', { hidden: true });
  await seed.follow(pool, 'ali', 'ece');
  await seed.follow(pool, 'ali', 'mert');
  await seed.block(pool, 'yazar', 'engelli');
});
after(async () => { await api.close(); await pool.end(); });
beforeEach(() => { sent.length = 0; sentIds.length = 0; });

describe('bölüm anketi', () => {
  it('yalnız yazar kurar; oy vermeden sayılar dönmez, oy tek ve değişmez', async () => {
    assert.equal((await api.call('PUT', '/v1/chapters/c2/poll', { as: 'ali', body: POLL })).status, 403);
    assert.equal((await api.call('PUT', '/v1/chapters/c2/poll', { as: 'yazar', body: { ...POLL, options: ['tek'] } })).status, 400);
    const created = await api.call('PUT', '/v1/chapters/c2/poll', { as: 'yazar', body: POLL });
    assert.equal(created.status, 200);

    const guest = (await api.call('GET', '/v1/chapters/c2/poll?storyId=s1')).body;
    assert.deepEqual(guest.options, [{ label: 'Açsın' }, { label: 'Beklesin' }, { label: 'Kaçsın' }]);
    assert.equal(guest.closed, false);
    assert.equal((await api.call('GET', '/v1/chapters/c2/poll?storyId=baska')).status, 404);

    const voted = await api.call('POST', '/v1/chapters/c2/poll/vote', { as: 'ali', body: { option: 1 } });
    assert.equal(voted.status, 200);
    assert.deepEqual(voted.body.options.map(option => option.votes), [0, 1, 0]);
    assert.equal(voted.body.myVote, 1);
    const again = await api.call('POST', '/v1/chapters/c2/poll/vote', { as: 'ali', body: { option: 0 } });
    assert.deepEqual([again.status, again.body.error], [409, 'already_voted']);
    assert.equal((await api.call('POST', '/v1/chapters/c2/poll/vote', { as: 'ece', body: { option: 3 } })).status, 400);
    assert.equal((await api.call('PUT', '/v1/chapters/c2/poll', { as: 'yazar', body: POLL })).body.error, 'poll_has_votes');
    // c2 yayına girdi: anket artık değiştirilemez.
    await pool.query(`UPDATE stories SET chapter_ids = '{c1,c2}', chapters_count = 2 WHERE id = 's1'`);
    assert.equal((await api.call('PUT', '/v1/chapters/c2/poll', { as: 'yazar', body: POLL })).body.error, 'poll_locked');
  });

  it('engelli kullanıcı anketi görmez; gizli hikâyenin anketi yok sayılır', async () => {
    assert.equal((await api.call('GET', '/v1/chapters/c2/poll', { as: 'engelli' })).status, 404);
    await pool.query(`INSERT INTO chapter_polls (chapter_id, story_id, author_id, question, options)
                      VALUES ('g1', 'gizli', 'yazar', 'Soru', '{a,b}')`);
    assert.equal((await api.call('GET', '/v1/chapters/g1/poll', { as: 'ali' })).status, 404);
  });

  it('"Haber ver" açılır, kapanır', async () => {
    assert.deepEqual((await api.call('POST', '/v1/chapters/c2/poll/notify', { as: 'ece' })).body, { notify: true });
    assert.equal((await api.call('GET', '/v1/chapters/c2/poll', { as: 'ece' })).body.notify, true);
    await api.call('DELETE', '/v1/chapters/c2/poll/notify', { as: 'ece' });
    assert.equal((await api.call('GET', '/v1/chapters/c2/poll', { as: 'ece' })).body.notify, false);
  });
});

describe('sonraki bölüm ve hatırlatma', () => {
  it('plan yoksa 404; 3 kişiden azken sayı yok; avatar yalnız takip edilenlerden', async () => {
    assert.equal((await api.call('GET', '/v1/stories/s1/next-chapter')).status, 404);
    await pool.query(`UPDATE stories SET next_chapter_id = 'c3', next_chapter_at = now() + interval '2 days',
                      next_chapter_premiere = true WHERE id = 's1'`);
    const first = await api.call('POST', '/v1/stories/s1/next-chapter/remind', { as: 'ece' });
    assert.deepEqual([first.body.reminded, first.body.waiting], [true, null]);
    assert.equal((await api.call('POST', '/v1/stories/s1/next-chapter/remind', { as: 'yazar' })).status, 409);
    await api.call('POST', '/v1/stories/s1/next-chapter/remind', { as: 'mert' });
    await api.call('POST', '/v1/stories/s1/next-chapter/remind', { as: 'su' });

    const view = (await api.call('GET', '/v1/stories/s1/next-chapter', { as: 'ali' })).body;
    assert.equal(view.waiting, 3);
    assert.equal(view.premiere, true);
    assert.deepEqual(view.waitingAvatars.map(user => user.id).sort(), ['ece', 'mert']);
    assert.equal(view.reminded, false);
    assert.ok(Math.abs(Date.parse(view.now) - Date.now()) < 5000, 'sunucu saati döner (geri sayım karşılaştırması)');
    const guest = (await api.call('GET', '/v1/stories/s1/next-chapter')).body;
    assert.deepEqual([guest.waiting, guest.waitingAvatars], [3, []]);

    const off = (await api.call('DELETE', '/v1/stories/s1/next-chapter/remind', { as: 'su' })).body;
    assert.deepEqual([off.reminded, off.waiting], [false, null]);
    await api.call('POST', '/v1/stories/s1/next-chapter/remind', { as: 'su' });
  });

  it('bölüm yayınlanınca: anket kapanır, kişi başına tek bildirim, satırlar silinir', async () => {
    await api.call('POST', '/v1/chapters/c2/poll/notify', { as: 'ece' });   // ece: hem hatırlatma hem anket
    await api.call('POST', '/v1/chapters/c2/poll/notify', { as: 'baran' }); // baran: yalnız anket
    await pool.query(`INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason)
                      VALUES ('s1', 'c3', 'engelli', 'reminder')`);

    const hooks = storyEventHooks(pool, { notifier });
    const doc = { id: 's1', createTime: null, ref: { parent: { parent: null } },
      data: () => ({ authorId: 'yazar', title: 'Hikâye s1', chaptersCount: 3, chapterIds: ['c1', 'c2', 'c3'],
        isPublished: true }) };
    await hooks.upsert(storyRow(doc));

    const byUser = Object.fromEntries(sent.map(notice => [notice.userId, notice]));
    // ali oy verdi; anket "sonucu sonraki bölümde açıkla" (revealNext, varsayılan) → otomatik Haber ver.
    assert.deepEqual(Object.keys(byUser).sort(), ['ali', 'baran', 'ece', 'mert', 'su'], 'engelli ve yazar yok, ece tek');
    assert.equal(byUser.ali.type, 'poll_result');
    assert.equal(byUser.ece.type, 'chapter_reminder');
    assert.deepEqual(byUser.ece.data.i18n.params, { story: 'Hikâye s1', chapter: 3 });
    assert.equal(byUser.ece.data.chapterId, 'c3');
    assert.equal(byUser.ece.data.chapterNumber, 3, 'dokununca yeni bölüm açılır');
    assert.equal(byUser.baran.type, 'poll_result');
    assert.equal(byUser.baran.data.chapterId, 'c2');
    assert.equal(byUser.baran.data.chapterNumber, 2, 'anketin bölümü');
    assert.equal(byUser.mert.senderId, 'yazar');
    assert.deepEqual(sentIds.sort(), ['chapterReminder_c3_ece', 'chapterReminder_c3_mert', 'chapterReminder_c3_su',
      'pollResult_c2_ali', 'pollResult_c2_baran'], 'deterministik kimlik: tür + bölüm + alıcı');

    // Aynı olay ikinci kez işlenir (sync yeniden denemesi): izleyici satırı kalmadığı için bildirim yok.
    sent.length = 0;
    await hooks.upsert(storyRow(doc));
    assert.equal(sent.length, 0, 'ikinci yayın olayında bildirim yok');

    assert.equal((await api.call('GET', '/v1/chapters/c2/poll', { as: 'ece' })).body.closed, true);
    const { rows } = await pool.query("SELECT count(*) AS left FROM chapter_watchers WHERE story_id = 's1'");
    assert.equal(rows[0].left, 0);
    const vote = await api.call('POST', '/v1/chapters/c2/poll/vote', { as: 'su', body: { option: 0 } });
    assert.deepEqual([vote.status, vote.body.error], [409, 'poll_closed']);
    // Kapalı ankette herkes sonucu görür.
    assert.ok('votes' in (await api.call('GET', '/v1/chapters/c2/poll')).body.options[0]);
  });

  it('30 günü dolan anket kapanır ve "Haber ver" diyene bildirim gider', async () => {
    await seed.story(pool, 's2', 'yazar', { chapters: [] });
    await api.call('PUT', '/v1/chapters/d1/poll', { as: 'yazar', body: { ...POLL, storyId: 's2' } });
    await pool.query(`UPDATE stories SET chapter_ids = '{d1}', chapters_count = 1 WHERE id = 's2'`);
    await api.call('POST', '/v1/chapters/d1/poll/notify', { as: 'mert' });
    await pool.query("UPDATE chapter_polls SET created_at = now() - interval '31 days' WHERE chapter_id = 'd1'");
    assert.equal(await closeExpiredPolls(pool, notifier), 1);
    assert.deepEqual(sent.map(notice => [notice.userId, notice.type, notice.data.chapterId]), [['mert', 'poll_result', 'd1']]);
    assert.deepEqual(sentIds, ['pollResult_d1_mert']);
    assert.equal(sent[0].data.chapterNumber, 1);
    assert.equal(await closeExpiredPolls(pool, notifier), 0, 'ikinci kez gitmez');
  });
});

describe('şu an okuyor', () => {
  it('3 kişiden az hikâye yanıtta yok; yazar sayılmaz; çıkış ve eski satırlar düşer', async () => {
    await seed.story(pool, 'p1', 'yazar');
    for (const reader of ['ali', 'ece', 'yazar']) {
      assert.equal((await api.call('POST', '/v1/presence/p1', { as: reader })).status, 204);
    }
    assert.equal((await api.call('POST', '/v1/presence/p1')).status, 401, 'misafir sinyal yollayamaz');
    assert.equal((await api.call('POST', '/v1/presence/gizli', { as: 'ali' })).status, 404);
    assert.deepEqual((await api.call('GET', '/v1/presence?storyIds=p1')).body, { counts: {} });

    // Sayım 15 sn önbellekte: yeni okur hemen görünmez, başka hikâye listesiyle sorulunca da aynı.
    await api.call('POST', '/v1/presence/p1', { as: 'mert' });
    await pool.query("UPDATE presence SET seen_at = now() - interval '5 minutes' WHERE user_id = 'ali'");
    await api.call('POST', '/v1/presence/p1', { as: 'su' });
    await seed.story(pool, 'p2', 'yazar');
    const counts = (await api.call('GET', '/v1/presence?storyIds=p2,p1')).body.counts;
    assert.deepEqual(counts, {}, 'p1 önbellekten (0); p2 yok');

    assert.equal((await api.call('GET', `/v1/presence?storyIds=${Array.from({ length: 51 }, (_, i) => `x${i}`)}`)).status, 400);
    await api.call('DELETE', '/v1/presence/p1', { as: 'mert' });
    await pool.query("UPDATE presence SET seen_at = now() - interval '2 days' WHERE user_id = 'ece'");
    assert.equal(await cleanupPresence(pool), 1);
  });

  it('önbellek dolunca güncel sayı: 3 ve üstü döner', async () => {
    const { createPresenceCounter } = await import('../services/presence.js');
    let clock = 0;
    const counts = createPresenceCounter(() => clock);
    await seed.story(pool, 'p3', 'yazar');
    for (const reader of ['ali', 'ece', 'mert']) await api.call('POST', '/v1/presence/p3', { as: reader });
    assert.deepEqual(await counts(pool, ['p3']), { counts: { p3: 3 } });
    await api.call('DELETE', '/v1/presence/p3', { as: 'ali' });
    assert.deepEqual(await counts(pool, ['p3']), { counts: { p3: 3 } }, '15 sn içinde aynı');
    clock = 16_000;
    assert.deepEqual(await counts(pool, ['p3']), { counts: {} });
  });
});

describe('şu an okuyor: pencere, engel, hız sınırı (3.14)', () => {
  it('90 sn içindeki sinyal sayılır, daha eskisi düşer; yazarla engelli okur sayılmaz', async () => {
    const { createPresenceCounter } = await import('../services/presence.js');
    const counts = createPresenceCounter(() => 0);
    await seed.story(pool, 'p4', 'yazar');
    for (const reader of ['ali', 'ece', 'mert', 'su']) await api.call('POST', '/v1/presence/p4', { as: reader });
    // Sinyalden sonra yazar 'su'yu engelledi (sinyal anında engel yoktu).
    await seed.block(pool, 'yazar', 'su');
    await pool.query("UPDATE presence SET seen_at = now() - interval '80 seconds' WHERE story_id = 'p4' AND user_id = 'ali'");
    assert.deepEqual(await counts(pool, ['p4']), { counts: { p4: 3 } }, 'ali (80 sn) sayılır, su sayılmaz');

    const later = createPresenceCounter(() => 0);
    await pool.query("UPDATE presence SET seen_at = now() - interval '100 seconds' WHERE story_id = 'p4' AND user_id = 'ali'");
    assert.deepEqual(await later(pool, ['p4']), { counts: {} }, '100 sn sessiz kalan düşer: 2 kişi, eşik altı');
    await pool.query("DELETE FROM blocks WHERE blocker_id = 'yazar' AND blocked_id = 'su'");
  });

  it('engelli okur sinyal yollayamaz (404); art arda sinyal satırı 20 sn\'den sık güncellemez', async () => {
    await seed.story(pool, 'p5', 'yazar');
    assert.equal((await api.call('POST', '/v1/presence/p5', { as: 'engelli' })).status, 404);
    await api.call('POST', '/v1/presence/p5', { as: 'ali' });
    await pool.query("UPDATE presence SET seen_at = now() - interval '10 seconds' WHERE story_id = 'p5'");
    await api.call('POST', '/v1/presence/p5', { as: 'ali' });
    const { rows: [fresh] } = await pool.query(
      "SELECT seen_at < now() - interval '5 seconds' AS kept FROM presence WHERE story_id = 'p5' AND user_id = 'ali'");
    assert.equal(fresh.kept, true, '10 sn önceki satır yerinde');
    await pool.query("UPDATE presence SET seen_at = now() - interval '30 seconds' WHERE story_id = 'p5'");
    await api.call('POST', '/v1/presence/p5', { as: 'ali' });
    const { rows: [bumped] } = await pool.query(
      "SELECT seen_at > now() - interval '5 seconds' AS fresh FROM presence WHERE story_id = 'p5' AND user_id = 'ali'");
    assert.equal(bumped.fresh, true, '30 sn sonra güncellenir');
  });

  it('hız sınırı: kullanıcı başına dakikada 10 sinyal, fazlası 429', async () => {
    const strict = await startApp(pool, { limitScale: 1 });
    try {
      const statuses = [];
      for (let i = 0; i < 11; i += 1) statuses.push((await strict.call('POST', '/v1/presence/p5', { as: 'baran' })).status);
      assert.deepEqual(statuses.slice(0, 10), Array(10).fill(204));
      assert.equal(statuses[10], 429);
      assert.equal((await strict.call('POST', '/v1/presence/p5', { as: 'mert' })).status, 204, 'başka kullanıcı etkilenmez');
    } finally {
      await strict.close();
    }
  });
});

describe('hikâye aynası: nextChapter', () => {
  const doc = data => ({ id: 'n1', createTime: null, ref: { parent: { parent: null } },
    data: () => ({ authorId: 'yazar', ...data }) });

  it('geçerli planı yansıtır, bozuk planı yok sayar', () => {
    const at = new Date('2026-12-20T18:00:00Z');
    const row = storyRow(doc({ nextChapter: { chapterId: 'c9', number: 9, publishAt: { toDate: () => at }, premiere: true } }));
    assert.deepEqual([row.next_chapter_id, row.next_chapter_at, row.next_chapter_premiere], ['c9', at, true]);
    const broken = storyRow(doc({ nextChapter: { chapterId: 'c9' } }));
    assert.deepEqual([broken.next_chapter_id, broken.next_chapter_at, broken.next_chapter_premiere], [null, null, false]);
    assert.equal(storyRow(doc({})).next_chapter_id, null);
  });
});
