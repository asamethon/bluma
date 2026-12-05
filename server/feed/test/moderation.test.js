// Şikâyet ve moderasyon kuyruğu.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { reportNotice } from '../services/reportNotices.js';
import { post, seed, setupDb, startApp } from './helpers.js';

let pool;
let api;
const notices = [];
const notifier = { reportResolved: async (...args) => { notices.push(args); } };

before(async () => {
  pool = await setupDb();
  api = await startApp(pool, { notifier });
  for (const id of ['ali', 'ece', 'su', 'mod']) await seed.user(pool, id);
});
after(async () => { await api.close(); await pool.end(); });

describe('şikâyet', () => {
  it('sebep zorunlu ve listeden; kendi gönderin şikâyet edilemez; tekrar yeni kayıt açmaz', async () => {
    const target = await post(api.call, 'ece', 'şikâyetlik');
    assert.equal((await api.call('POST', '/v1/reports', { as: 'ali', body: { postId: target.id, reason: 'yok' } })).status, 400);
    assert.equal((await api.call('POST', '/v1/reports', { as: 'ece', body: { postId: target.id, reason: 'spam' } })).status, 400);
    const body = { postId: target.id, reason: 'harassment', note: 'Yanıtlarda hakaret ediyor.' };
    assert.equal((await api.call('POST', '/v1/reports', { as: 'ali', body })).status, 201);
    assert.equal((await api.call('POST', '/v1/reports', { as: 'ali', body })).status, 200);
    const { rows } = await pool.query('SELECT count(*) AS n FROM reports');
    assert.equal(rows[0].n, 1);
  });
});

describe('moderasyon kuyruğu', () => {
  it('yalnız admin; kaldırma gönderiyi gizler ve şikâyetleri kapatır', async () => {
    const target = await post(api.call, 'ece', 'kaldırılacak');
    const parent = await post(api.call, 'su', 'üst');
    const reply = await post(api.call, 'ece', { body: 'kötü yanıt', replyTo: parent.id });
    for (const reporter of ['ali', 'su']) {
      await api.call('POST', '/v1/reports', { as: reporter, body: { postId: reply.id, reason: 'hate' } });
    }
    await api.call('POST', '/v1/reports', { as: 'ali', body: { postId: target.id, reason: 'spam' } });

    assert.equal((await api.call('GET', '/v1/admin/reports', { as: 'ali' })).status, 403);
    const queue = (await api.call('GET', '/v1/admin/reports', { as: 'admin:mod' })).body;
    assert.equal(queue.items[0].post.id, reply.id);
    assert.equal(queue.items[0].reports, 2);

    const res = await api.call('POST', `/v1/admin/posts/${reply.id}/resolve`, { as: 'admin:mod', body: { action: 'remove' } });
    assert.deepEqual(res.body, { resolved: 2 });
    assert.deepEqual(notices.at(-1), [['ali', 'su'], 'removed', reply.id]);
    assert.equal((await api.call('GET', `/v1/posts/${reply.id}`)).status, 404);
    assert.equal((await api.call('GET', `/v1/posts/${parent.id}`)).body.post.counts.replies, 0);

    await api.call('POST', `/v1/admin/posts/${target.id}/resolve`, { as: 'admin:mod', body: { action: 'dismiss' } });
    assert.deepEqual(notices.at(-1), [['ali'], 'dismissed', target.id]);
    assert.equal((await api.call('GET', `/v1/posts/${target.id}`)).status, 200);
    const open = (await api.call('GET', '/v1/admin/reports', { as: 'admin:mod' })).body.items.map(item => item.post.id);
    assert.ok(!open.includes(reply.id) && !open.includes(target.id));
    const removed = (await api.call('GET', '/v1/admin/reports?status=removed', { as: 'admin:mod' })).body;
    assert.equal(removed.items[0].post.id, reply.id);
  });
});

describe('şikâyet sonucu bildirimi', () => {
  it('gönderen alıcının kendisi (moderatör görünmez); eski istemci için yazılı metin, v4 için tarif', () => {
    const notice = reportNotice('ali', 'removed', '42');
    assert.equal(notice.userId, 'ali');
    assert.equal(notice.senderId, 'ali');
    assert.equal(notice.type, 'report_resolved');
    assert.ok(notice.title && notice.message);
    assert.equal(notice.data.i18n.titleKey, 'notifications.reportRemovedTitle');
    assert.throws(() => reportNotice('ali', 'bilinmeyen', '42'));
  });
});
