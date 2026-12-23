// Senin İçin: olay kartı ağırlığı, hikâye başına tek olay, sayfa sınırı.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { FOR_YOU_WINDOW_HOURS, forYouScore, scoreSql } from '../lib/ranking.js';
import { insertEvents } from '../sync/events.js';
import { ids, post, seed, setupDb, startApp } from './helpers.js';

let pool;
let api;

before(async () => {
  pool = await setupDb();
  api = await startApp(pool);
  for (const id of ['ali', 'ece', 'mert']) await seed.user(pool, id);
  for (const id of ['s1', 's2', 's3']) await seed.story(pool, id, 'mert');
});
after(async () => { await api.close(); await pool.end(); });
beforeEach(() => pool.query('DELETE FROM posts'));

/** Olay kartı ekler (sync yolu), `hours` saat geriye taşır; gönderi kimliği. */
async function event(storyId, name, hours, type = 'new_chapter') {
  const key = `${type}:${storyId}:${name}`;
  await insertEvents(pool, [{ authorId: 'mert', type, key, storyId, chapterId: type === 'new_chapter' ? 'c1' : null }]);
  const { rows } = await pool.query('SELECT id FROM posts WHERE event_key = $1', [key]);
  await seed.age(pool, rows[0].id, hours);
  return String(rows[0].id);
}
async function userPost(hours) {
  const { id } = await post(api.call, 'ece', `gönderi ${hours}`);
  await seed.age(pool, id, hours);
  return String(id);
}
const forYou = async (query = 'limit=50') => (await api.call('GET', `/v1/feed/for-you?${query}`, { as: 'ali' })).body;
const feedIds = async () => ids(await forYou()).map(String);

describe('Senin İçin: olay kartları', () => {
  it('aynı saatte 1 gönderi + aynı hikâyenin 3 olayı → önce gönderi, sonra tek (en yeni) olay', async () => {
    const mine = await userPost(1);
    const cards = [await event('s1', 'a', 1), await event('s1', 'b', 1), await event('s1', 'c', 1, 'story_completed')];
    // Üçü de aynı ana: eşitlikte en son eklenen kalır.
    await pool.query("UPDATE posts SET created_at = date_trunc('hour', now()) - interval '1 hour'");
    assert.deepEqual(await feedIds(), [mine, cards[2]]);
  });

  it('en yeni olay kalır (id sırasından bağımsız); başka hikâyenin olayı ve gönderiler süzülmez', async () => {
    const newest = await event('s1', 'a', 2);
    await event('s1', 'b', 30);
    await event('s1', 'c', 100);
    const other = await event('s2', 'a', 3);
    const linked = [];
    for (let i = 0; i < 2; i++) {
      const chapterLink = { storyId: 's1', chapterId: 'c1' };
      linked.push(String((await post(api.call, 'ece', { body: `bölüm ${i}`, chapterLink })).id));
    }
    assert.deepEqual(await feedIds(), [linked[1], linked[0], newest, other]);
  });

  it('SQL skoru forYouScore ile aynı', async () => {
    await userPost(5);
    await event('s1', 'a', 5);
    await pool.query('UPDATE posts SET likes_count = 3, replies_count = 2, reposts_count = 1');
    const { rows } = await pool.query(`SELECT p.kind, ${scoreSql('p', 'now()')} AS score,
      extract(epoch FROM now() - p.created_at)::float8 / 3600 AS age FROM posts p`);
    assert.deepEqual(rows.map(row => row.kind).sort(), ['event', 'post']);
    for (const { kind, score, age } of rows) {
      const expected = forYouScore({ kind, likes: 3, replies: 2, reposts: 1 }, age);
      assert.ok(Math.abs(score - expected) < 1e-9, `${kind}: ${score} ≠ ${expected}`);
    }
  });

  it('sayfa sınırında tekrar ya da atlama yok (her sayfa boyunda, araya yeni olay girse de)', async () => {
    const old = FOR_YOU_WINDOW_HOURS + 10;
    for (const hours of [1, 1, 6, 20, old, old + 50]) await userPost(hours);
    await event('s1', 'a', 1); await event('s1', 'b', 6); await event('s1', 'c', old);
    await event('s2', 'a', 20); await event('s2', 'b', old);
    const s3 = await event('s3', 'a', old); await event('s3', 'b', old + 20);
    // Aynı an, aynı skor: sıra yalnız id'ye kalır.
    await pool.query("UPDATE posts SET created_at = date_trunc('second', created_at)");
    const all = await feedIds();
    assert.equal(all.length, 6 + 3);
    assert.ok(all.includes(s3));

    for (let limit = 1; limit <= all.length; limit++) {
      const seen = [];
      let cursor = null;
      do {
        const page = await forYou(`limit=${limit}${cursor ? `&cursor=${cursor}` : ''}`);
        seen.push(...ids(page).map(String));
        cursor = page.nextCursor;
        // Kaydırma sürerken s1'e yeni bölüm: asOf'tan sonra, bu oturumun sırasını değiştirmez.
        if (seen.length === limit) {
          const key = `new_chapter:s1:canli${limit}`;
          await insertEvents(pool, [{ authorId: 'mert', type: 'new_chapter', key, storyId: 's1', chapterId: 'c2' }]);
        }
      } while (cursor);
      assert.deepEqual(seen, all, `limit=${limit}`);
      await pool.query("DELETE FROM posts WHERE event_key LIKE '%:canli%'");
    }
  });
});
