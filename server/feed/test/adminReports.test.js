// Birleşik moderasyon kuyruğu (v4 Faz 4, PR 4.12): GET /v1/admin/reports gönderi + soru +
// prömiyer sohbeti şikâyetlerini tek listede, en çok bildirilen önce, imleçle döndürür;
// sohbet mesajı kararı POST /v1/admin/premiere-messages/:id/resolve.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { post, seed, setupDb, startApp } from './helpers.js';

let pool;
let api;
const notifier = { reportResolved: async () => {}, readerNotices: async () => {}, questionNotices: async () => {} };
const admin = (method, path, body) => api.call(method, path, { as: 'admin:mod', body });

before(async () => {
  pool = await setupDb();
  api = await startApp(pool, { notifier });
  for (const id of ['mert', 'ece', 'ali', 'su', 'kemal']) await seed.user(pool, id);
  await seed.story(pool, 's1', 'mert');
});
after(async () => { await api.close(); await pool.end(); });

describe('birleşik şikâyet listesi', () => {
  const ids = {};

  before(async () => {
    const reported = await post(api.call, 'ece', 'şikâyetlik gönderi');
    ids.post = reported.id;
    await api.call('POST', '/v1/reports', { as: 'ali', body: { postId: reported.id, reason: 'spam' } });

    const { rows: [question] } = await pool.query(
      "INSERT INTO questions (recipient_id, asker_id, anonymous, body) VALUES ('mert', 'kemal', true, 'Kaba soru') RETURNING id");
    ids.question = String(question.id);
    for (const reporter of ['mert', 'ali', 'su']) {
      await pool.query("INSERT INTO question_reports (question_id, reporter_id, reason) VALUES ($1, $2, 'harassment')",
        [question.id, reporter]);
    }

    await pool.query(`INSERT INTO premieres (chapter_id, story_id, author_id, starts_at, ends_at)
      VALUES ('c3', 's1', 'mert', now(), now() + interval '1 hour')`);
    const { rows: [message] } = await pool.query(
      "INSERT INTO premiere_messages (chapter_id, user_id, body) VALUES ('c3', 'kemal', 'spoiler!') RETURNING id");
    ids.message = String(message.id);
    for (const reporter of ['ali', 'su']) {
      await pool.query("INSERT INTO premiere_reports (message_id, reporter_id, reason) VALUES ($1, $2, 'untagged_spoiler')",
        [message.id, reporter]);
    }
  });

  it('yalnız admin; üç tür tek listede, en çok bildirilen önce', async () => {
    assert.equal((await api.call('GET', '/v1/admin/reports', { as: 'ali' })).status, 403);
    const { body } = await admin('GET', '/v1/admin/reports');
    assert.deepEqual(body.items.map(item => [item.kind, item.reports]),
      [['question', 3], ['premiere_message', 2], ['post', 1]]);
    const [question, message, postItem] = body.items;
    assert.equal(question.question.id, ids.question);
    assert.equal(question.question.askerId, 'kemal', 'moderasyon soranı görür');
    assert.equal(message.message.id, ids.message);
    assert.deepEqual([message.message.storyId, message.message.storyTitle, message.message.author.id, message.message.body],
      ['s1', 'Hikâye s1', 'kemal', 'spoiler!']);
    assert.deepEqual(message.reasons, ['untagged_spoiler']);
    assert.equal(postItem.post.id, ids.post, 'gönderi öğesinin şekli aynı');
    assert.equal(body.nextCursor, null);
  });

  it('imleçle sayfalama türler arasında kopyasız', async () => {
    const first = (await admin('GET', '/v1/admin/reports?limit=2')).body;
    assert.deepEqual(first.items.map(item => item.kind), ['question', 'premiere_message']);
    const second = (await admin('GET', `/v1/admin/reports?limit=2&cursor=${first.nextCursor}`)).body;
    assert.deepEqual(second.items.map(item => item.kind), ['post']);
    assert.equal((await admin('GET', '/v1/admin/reports?cursor=bozuk')).status, 400);
  });

  it('sohbet mesajı kararı: kaldır → mesaj silinir, şikâyetler kapanır; tekrar 404', async () => {
    assert.equal((await admin('POST', `/v1/admin/premiere-messages/${ids.message}/resolve`, { action: 'nope' })).status, 400);
    const res = await admin('POST', `/v1/admin/premiere-messages/${ids.message}/resolve`, { action: 'remove' });
    assert.deepEqual(res.body, { resolved: 2 });
    const { rows: [message] } = await pool.query('SELECT deleted_at FROM premiere_messages WHERE id = $1', [ids.message]);
    assert.ok(message.deleted_at);
    assert.equal((await admin('POST', `/v1/admin/premiere-messages/${ids.message}/resolve`, { action: 'dismiss' })).status, 404);
    const open = (await admin('GET', '/v1/admin/reports')).body.items.map(item => item.kind);
    assert.deepEqual(open, ['question', 'post']);
    const removed = (await admin('GET', '/v1/admin/reports?status=removed')).body.items;
    assert.deepEqual(removed.map(item => [item.kind, item.message?.deleted]), [['premiere_message', true]]);
  });

  it('soru kararı birleşik listeden de düşer', async () => {
    await admin('POST', `/v1/admin/questions/${ids.question}/resolve`, { action: 'dismiss' });
    assert.deepEqual((await admin('GET', '/v1/admin/reports')).body.items.map(item => item.kind), ['post']);
  });
});
