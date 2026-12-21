// Beğenenler ve yeniden paylaşanlar listesi: yalnız yazar, engel/silinmiş hesap süzgeci,
// sayfalama ve gönderideki sayıyla tutarlılık.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { post, seed, setupDb, startApp } from './helpers.js';

let pool;
let api;
let target;
const people = ['ali', 'ece', 'mert', 'su', 'baran', 'nil', 'eski'];

before(async () => {
  pool = await setupDb();
  api = await startApp(pool);
  await seed.user(pool, 'yazar');
  for (const id of people) await seed.user(pool, id);
  target = await post(api.call, 'yazar', 'beğenilecek');
  for (const [index, id] of people.entries()) {
    await api.call('POST', `/v1/posts/${target.id}/like`, { as: id });
    await pool.query('UPDATE post_likes SET created_at = now() - make_interval(mins => $2) WHERE user_id = $1',
      [id, 100 - index]);
  }
  await api.call('POST', `/v1/posts/${target.id}/repost`, { as: 'ece' });
  await api.call('POST', `/v1/posts/${target.id}/repost`, { as: 'mert' });
  await seed.follow(pool, 'yazar', 'nil');
  await seed.block(pool, 'yazar', 'su');
  await seed.block(pool, 'baran', 'yazar');
  await pool.query("DELETE FROM users WHERE id = 'eski'");
});
after(async () => { await api.close(); await pool.end(); });

const list = (kind, as, query = '') => api.call('GET', `/v1/posts/${target.id}/${kind}${query}`, { as });

describe('beğenenler ve yeniden paylaşanlar', () => {
  it('yalnız yazar: başkası 403, misafir 401, silinmiş gönderi 404', async () => {
    assert.equal((await list('likes', 'ali')).status, 403);
    assert.equal((await list('reposts', 'ece')).status, 403);
    assert.equal((await list('likes')).status, 401);
    const gone = await post(api.call, 'yazar', 'silinecek');
    await api.call('DELETE', `/v1/posts/${gone.id}`, { as: 'yazar' });
    assert.equal((await api.call('GET', `/v1/posts/${gone.id}/likes`, { as: 'yazar' })).status, 404);
  });

  it('en yeni önce; engelleyen/engellenen ve silinmiş hesap yok; takip durumu', async () => {
    const res = await list('likes', 'yazar');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.items.map(item => item.user.id), ['nil', 'mert', 'ece', 'ali']);
    assert.equal(res.body.total, 4);
    assert.equal(res.body.nextCursor, null);
    assert.deepEqual(res.body.items[0].user, { id: 'nil', username: 'nil', displayName: 'NIL', profileImage: null });
    assert.equal(res.body.items[0].isFollowing, true);
    assert.equal(res.body.items[1].isFollowing, false);
    assert.match(res.body.items[0].at, /^\d{4}-\d{2}-\d{2}T/);
  });

  it('sayfalama: imleç kesintisiz, bozuk imleç 400', async () => {
    const first = await list('likes', 'yazar', '?limit=3');
    assert.deepEqual(first.body.items.map(item => item.user.id), ['nil', 'mert', 'ece']);
    assert.ok(first.body.nextCursor);
    const second = await list('likes', 'yazar', `?limit=3&cursor=${first.body.nextCursor}`);
    assert.deepEqual(second.body.items.map(item => item.user.id), ['ali']);
    assert.equal(second.body.nextCursor, null);
    assert.equal(second.body.total, 4);
    const forged = Buffer.from(JSON.stringify({ t: "x'; DROP", u: 'a' })).toString('base64url');
    assert.equal((await list('likes', 'yazar', `?cursor=${forged}`)).status, 400);
  });

  it('aynı milisaniyedeki beğeniler sayfa sınırında kaybolmaz', async () => {
    const same = await post(api.call, 'yazar', 'aynı an');
    for (const id of ['ali', 'ece', 'mert']) await api.call('POST', `/v1/posts/${same.id}/like`, { as: id });
    await pool.query(`UPDATE post_likes SET created_at = '2026-12-01 10:00:00.123456+00' WHERE post_id = $1 AND user_id = 'mert'`, [Number(same.id)]);
    await pool.query(`UPDATE post_likes SET created_at = '2026-12-01 10:00:00.123400+00' WHERE post_id = $1 AND user_id <> 'mert'`, [Number(same.id)]);
    const seen = [];
    let cursor = '';
    do {
      const page = await api.call('GET', `/v1/posts/${same.id}/likes?limit=1${cursor ? `&cursor=${cursor}` : ''}`, { as: 'yazar' });
      seen.push(...page.body.items.map(item => item.user.id));
      cursor = page.body.nextCursor;
    } while (cursor);
    assert.deepEqual(seen, ['mert', 'ece', 'ali']);
  });

  it('yeniden paylaşanlar ve sayılar listeyle tutarlı (yazar görünümü)', async () => {
    const reposts = await list('reposts', 'yazar');
    assert.deepEqual(reposts.body.items.map(item => item.user.id).sort(), ['ece', 'mert']);
    const own = (await api.call('GET', `/v1/posts/${target.id}`, { as: 'yazar' })).body.post;
    assert.equal(own.counts.likes, 4, 'yazara: süzülmüş sayı');
    assert.equal(own.counts.reposts, 2);
    const other = (await api.call('GET', `/v1/posts/${target.id}`, { as: 'ali' })).body.post;
    assert.equal(other.counts.likes, 7, 'başkasına: ham sayaç (eskisi gibi)');
    const toggled = await api.call('POST', `/v1/posts/${target.id}/like`, { as: 'yazar' });
    assert.equal(toggled.body.count, 5, 'yazarın kendi beğenisi de süzülmüş sayıyla döner');
    assert.equal((await list('likes', 'yazar')).body.total, 5);
  });
});
