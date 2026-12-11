// Hesap silme: kullanıcının Akış'taki bütün izleri (services/accountPurge.js)
// ve sync'in users silmesine tepkisi (sync/userHooks.js).
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { findOrphans, purgeUser } from '../services/accountPurge.js';
import { FULL_SYNC_PURGE_MAX, userPurgeHooks } from '../sync/userHooks.js';
import { post, seed, setupDb, startApp } from './helpers.js';

let pool;
let api;
const count = async (sql, params = []) => Number((await pool.query(sql, params)).rows[0].n);
const traces = uid => count(
  `SELECT (SELECT count(*) FROM post_likes WHERE user_id = $1) + (SELECT count(*) FROM reposts WHERE user_id = $1)
        + (SELECT count(*) FROM poll_votes WHERE user_id = $1) + (SELECT count(*) FROM chapter_poll_votes WHERE user_id = $1)
        + (SELECT count(*) FROM chapter_polls WHERE author_id = $1) + (SELECT count(*) FROM chapter_watchers WHERE user_id = $1)
        + (SELECT count(*) FROM presence WHERE user_id = $1)
        + (SELECT count(*) FROM user_mutes WHERE user_id = $1 OR muted_id = $1) + (SELECT count(*) FROM tag_mutes WHERE user_id = $1)
        + (SELECT count(*) FROM reports WHERE reporter_id = $1 OR target_id = $1)
        + (SELECT count(*) FROM follows WHERE follower_id = $1 OR followee_id = $1)
        + (SELECT count(*) FROM blocks WHERE blocker_id = $1 OR blocked_id = $1)
        + (SELECT count(*) FROM conversations WHERE author_id = $1 OR board_owner_id = $1)
        + (SELECT count(*) FROM stories WHERE author_id = $1) + (SELECT count(*) FROM users WHERE id = $1)
        + (SELECT count(*) FROM chapter_finishes WHERE user_id = $1) + (SELECT count(*) FROM story_mutes WHERE user_id = $1)
        + (SELECT count(*) FROM loyal_readers WHERE user_id = $1) + (SELECT count(*) FROM reader_badges WHERE user_id = $1)
        + (SELECT count(*) FROM chapter_extras_mirror WHERE story_id = 'gs')
        + (SELECT count(*) FROM premiere_messages WHERE user_id = $1) + (SELECT count(*) FROM premiere_first_readers WHERE user_id = $1)
        + (SELECT count(*) FROM premiere_reminded WHERE user_id = $1) + (SELECT count(*) FROM premiere_reports WHERE reporter_id = $1)
        + (SELECT count(*) FROM premieres WHERE author_id = $1)
        + (SELECT count(*) FROM posts WHERE author_id = $1 AND (body <> '' OR media IS NOT NULL OR deleted_at IS NULL)) AS n`,
  [uid]);
const postRow = async id => (await pool.query('SELECT * FROM posts WHERE id = $1', [Number(id)])).rows[0];

before(async () => {
  pool = await setupDb();
  api = await startApp(pool);
  for (const id of ['giden', 'ali', 'ece', 'yazar']) await seed.user(pool, id);
  await seed.story(pool, 's1', 'yazar', { chapters: ['c1', 'c2'] });
  await seed.story(pool, 'gs', 'giden', { chapters: ['g1', 'g2'] });
});
after(async () => { await api.close(); await pool.end(); });

describe('hesap silme: Akış izleri', () => {
  const ctx = {};

  before(async () => {
    const as = (method, path, user, body) => api.call(method, path, { as: user, body });
    ctx.aliPost = await post(api.call, 'ali', 'ali yazdı');
    ctx.aliPoll = await post(api.call, 'ali', { body: 'Hangisi?', poll: { options: ['A', 'B'], durationHours: 24 } });
    ctx.lonely = await post(api.call, 'giden', 'tek başına #iz');
    ctx.discussed = await post(api.call, 'giden', 'tartışılan @ali');
    ctx.aliReply = await post(api.call, 'ali', { body: 'yanıt', replyTo: ctx.discussed.id });
    ctx.gidenReply = await post(api.call, 'giden', { body: 'aliye yanıt', replyTo: ctx.aliPost.id });
    ctx.gidenQuote = await post(api.call, 'giden', { body: 'alıntı', quotedPostId: ctx.aliPost.id });
    await as('POST', `/v1/posts/${ctx.aliPost.id}/like`, 'giden');
    await as('POST', `/v1/posts/${ctx.aliPost.id}/repost`, 'giden');
    await as('POST', `/v1/posts/${ctx.aliPoll.id}/vote`, 'giden', { option: 1 });
    await as('POST', `/v1/posts/${ctx.lonely.id}/like`, 'ece');
    await as('POST', '/v1/mutes', 'giden', { tag: '#spoiler' });
    await as('POST', '/v1/mutes', 'giden', { userId: 'ece' });
    await as('POST', '/v1/mutes', 'ali', { userId: 'giden' });
    await as('POST', '/v1/reports', 'giden', { postId: ctx.aliPost.id, reason: 'spam' });
    await as('POST', '/v1/reports', 'ece', { postId: ctx.discussed.id, reason: 'spam' });
    await as('PUT', '/v1/chapters/c3/poll', 'yazar', { storyId: 's1', question: 'Ne olur?', options: ['X', 'Y'] });
    await as('POST', '/v1/chapters/c3/poll/vote', 'giden', { option: 0 });
    await as('POST', '/v1/chapters/c3/poll/notify', 'giden');
    await as('PUT', '/v1/chapters/g3/poll', 'giden', { storyId: 'gs', question: 'Benim anketim', options: ['1', '2'] });
    await as('POST', '/v1/chapters/g3/poll/vote', 'ece', { option: 1 });
    await as('POST', '/v1/presence/s1', 'giden');
    await seed.follow(pool, 'giden', 'ali');
    await seed.follow(pool, 'ece', 'giden');
    await seed.block(pool, 'ali', 'giden');
    await seed.board(pool, 'b1', 'giden', 'ali');
    await pool.query(`INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ('s1', 'c3', 'giden', 'reminder')`);
    // Faz 4 (004_author.sql): bitiş, susturma, Sadık Okur, rozet, kendi hikâyesinin ek aynası.
    assert.equal((await as('POST', '/v1/chapters/c1/finish', 'giden', { storyId: 's1' })).status, 200);
    await as('POST', '/v1/chapters/c1/finish', 'ece', { storyId: 's1' });
    await pool.query(`INSERT INTO story_mutes (story_id, user_id) VALUES ('s1', 'giden')`);
    await pool.query(`INSERT INTO loyal_readers (story_id, user_id, rank, chapters, rereads) VALUES ('s1', 'giden', 1, 2, 0)`);
    await pool.query(`INSERT INTO reader_badges (user_id, kind, story_id) VALUES ('giden', 'loyal_reader', 's1')`);
    await pool.query(`INSERT INTO chapter_extras_mirror (chapter_id, story_id, mood) VALUES ('g1', 'gs', 'rain'), ('c1', 's1', 'sea')`);
    // Faz 4 (005_premiere.sql): yazarın odası (s1/c2) ve gidenin kendi odası (gs/g2).
    await pool.query(`INSERT INTO premieres (chapter_id, story_id, author_id, starts_at, ends_at) VALUES
      ('c2', 's1', 'yazar', now(), now() + interval '1 hour'), ('g2', 'gs', 'giden', now(), now() + interval '1 hour')`);
    await pool.query(`INSERT INTO premiere_reminded (chapter_id, user_id) VALUES ('c2', 'giden'), ('c2', 'ece')`);
    await pool.query(`INSERT INTO premiere_first_readers (chapter_id, user_id, rank) VALUES ('c2', 'giden', 1), ('c2', 'ece', 2)`);
    const { rows: msgs } = await pool.query(`INSERT INTO premiere_messages (chapter_id, user_id, body) VALUES
      ('c2', 'giden', 'benim'), ('c2', 'ece', 'ecenin'), ('g2', 'ece', 'gidenin odasında') RETURNING id`);
    await pool.query(`INSERT INTO premiere_reports (message_id, reporter_id, reason) VALUES ($1, 'giden', 'spam'), ($2, 'ece', 'spam')`,
      [msgs[1].id, msgs[0].id]);
    assert.ok(await traces('giden') > 20, 'kurulumda izler oluştu');
  });

  it('kullanıcıya ait her satır gider, başkalarının sayaçları düzelir', async () => {
    const counts = await purgeUser(pool, 'giden');
    assert.equal(await traces('giden'), 0);
    assert.equal(counts.users, 1);

    const aliPost = await postRow(ctx.aliPost.id);
    assert.deepEqual([aliPost.likes_count, aliPost.reposts_count, aliPost.replies_count, aliPost.quotes_count], [0, 0, 0, 0]);
    const { rows: options } = await pool.query('SELECT votes_count FROM poll_options WHERE post_id = $1 ORDER BY idx',
      [Number(ctx.aliPoll.id)]);
    assert.deepEqual(options.map(row => row.votes_count), [0, 0]);
    assert.equal(await count('SELECT count(*) AS n FROM chapter_poll_votes WHERE chapter_id = $1', ['c3']), 0);
    assert.equal(await count('SELECT count(*) AS n FROM chapter_polls WHERE chapter_id = $1', ['g3']), 0, 'kendi anketi ve oyları');
    assert.equal(await count('SELECT count(*) AS n FROM chapter_polls WHERE chapter_id = $1', ['c3']), 1, 'başkasının anketi kalır');
    assert.equal(await count('SELECT count(*) AS n FROM chapter_finishes WHERE chapter_id = $1', ['c1']), 1, 'başkasının bitişi kalır');
    assert.equal(await count('SELECT count(*) AS n FROM chapter_extras_mirror WHERE story_id = $1', ['s1']), 1, 'başkasının eki kalır');
    assert.equal(await count('SELECT count(*) AS n FROM user_mutes WHERE user_id = $1', ['ali']), 0);
    assert.equal(await count(`SELECT count(*) AS n FROM premiere_messages WHERE chapter_id = 'c2'`), 1, 'ecenin mesajı kalır');
    assert.equal(await count(`SELECT count(*) AS n FROM premiere_reports`), 0, 'mesajına gelen şikâyet de gider');
    assert.equal(await count(`SELECT count(*) AS n FROM premiere_first_readers WHERE chapter_id = 'c2'`), 1);
    assert.equal(await count(`SELECT count(*) AS n FROM premiere_reminded WHERE chapter_id = 'c2'`), 1);
    assert.equal(await count(`SELECT count(*) AS n FROM premieres`), 1, 'gidenin odası mesajlarıyla gitti');
    assert.equal(await count(`SELECT count(*) AS n FROM premiere_messages WHERE chapter_id = 'g2'`), 0);
  });

  it('yanıtsız gönderiler silinir; yanıtı olan boş iz olarak kalır, yanıtlar yaşar', async () => {
    assert.equal(await postRow(ctx.lonely.id), undefined);
    assert.equal(await postRow(ctx.gidenReply.id), undefined);
    assert.equal(await postRow(ctx.gidenQuote.id), undefined);
    assert.equal(await count('SELECT count(*) AS n FROM post_tags WHERE tag = $1', ['iz']), 0);

    const tomb = await postRow(ctx.discussed.id);
    assert.equal(tomb.body, '');
    assert.deepEqual(tomb.mentions, []);
    assert.ok(tomb.deleted_at);
    assert.equal(await count('SELECT count(*) AS n FROM reports WHERE post_id = $1', [Number(ctx.discussed.id)]), 0);
    assert.equal((await api.call('GET', `/v1/posts/${ctx.discussed.id}`, { as: 'ali' })).status, 404);

    // Silinmiş gönderinin yanıt listesi, yazarın kendi silmesindeki gibi kapanır; yanıt tek başına açılır.
    assert.equal((await api.call('GET', `/v1/posts/${ctx.discussed.id}/replies`, { as: 'ece' })).status, 404);
    assert.equal((await api.call('GET', `/v1/posts/${ctx.aliReply.id}`, { as: 'ece' })).status, 200);
  });

  it('ikinci çağrı iz bulmaz; yetim listesi boş', async () => {
    const { tombstones, ...counts } = await purgeUser(pool, 'giden');
    assert.equal(tombstones, 1, 'boş iz yerinde kalır');
    assert.ok(Object.values(counts).every(n => n === 0), JSON.stringify(counts));
    assert.deepEqual(await findOrphans(pool), []);
  });
});

describe('yetimler ve sync kancası', () => {
  it('aynada olmayan ama izi kalan kimliği bulur', async () => {
    await post(api.call, 'hayalet', 'aynada yokum');
    assert.deepEqual(await findOrphans(pool), ['hayalet']);
    await purgeUser(pool, 'hayalet');
    assert.deepEqual(await findOrphans(pool), []);
  });

  it('canlı silme olayı purge çağırır', async () => {
    const calls = [];
    const hooks = userPurgeHooks(pool, { purge: async (_, uid) => { calls.push(uid); return {}; }, log: quiet });
    await hooks.remove(['ece']);
    assert.deepEqual(calls, ['ece']);
  });

  it('tam eşitlemede kayıplar silinir, sınırı aşan toplu kayıp silinmez', async () => {
    const calls = [];
    const errors = [];
    const hooks = userPurgeHooks(pool, {
      purge: async (_, uid) => { calls.push(uid); return {}; },
      log: { log() {}, error: message => errors.push(message) },
    });
    await hooks.full([{ id: 'ali' }, { id: 'yazar' }]);
    assert.deepEqual(calls, ['ece']);

    calls.length = 0;
    for (let i = 0; i <= FULL_SYNC_PURGE_MAX; i += 1) await seed.user(pool, `toplu${String(i).padStart(2, '0')}`);
    await hooks.full([]);
    assert.deepEqual(calls, []);
    assert.match(errors.join('\n'), /SİLİNMEDİ/);
  });

  it('purge hatası yansıtmayı durdurmaz', async () => {
    const errors = [];
    const hooks = userPurgeHooks(pool, {
      purge: async () => { throw new Error('bağlantı yok'); },
      log: { log() {}, error: (...args) => errors.push(args.join(' ')) },
    });
    await hooks.remove(['ali']);
    assert.match(errors[0], /bağlantı yok/);
  });
});

const quiet = { log() {}, error() {} };
