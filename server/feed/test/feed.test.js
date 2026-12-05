// Sıralama, Takip birleşimi, süzme (sessize alma), new-count, etiketler, olaylar.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { insertEvents } from '../sync/events.js';
import { ids, post, seed, setupDb, startApp } from './helpers.js';

let pool;
let api;

before(async () => {
  pool = await setupDb();
  api = await startApp(pool);
  for (const id of ['ali', 'ece', 'mert', 'su', 'baran']) await seed.user(pool, id);
  await seed.follow(pool, 'ali', 'ece');
  await seed.story(pool, 's1', 'mert', { category: 'mystery' });
});
after(async () => { await api.close(); await pool.end(); });

describe('Senin İçin', () => {
  it('önce 72 saat skor sırasıyla, sonra 30 güne kadar eskiler; imleç bölüm sınırında kesintisiz', async () => {
    const ancient = await post(api.call, 'su', 'çok eski');
    await seed.age(pool, ancient.id, 40 * 24);
    const tenDays = await post(api.call, 'su', 'on günlük');
    await seed.age(pool, tenDays.id, 10 * 24);
    const old = await post(api.call, 'su', 'eski ama çok beğenilmiş');
    await seed.age(pool, old.id, 80);
    await pool.query('UPDATE posts SET likes_count = 500 WHERE id = $1', [Number(old.id)]);
    const day = await post(api.call, 'su', 'dünden');
    await seed.age(pool, day.id, 24);
    const popular = await post(api.call, 'su', 'popüler');
    await seed.age(pool, popular.id, 5);
    await pool.query('UPDATE posts SET likes_count = 40, replies_count = 5 WHERE id = $1', [Number(popular.id)]);
    const fresh = await post(api.call, 'su', 'taze');

    const all = ids((await api.call('GET', '/v1/feed/for-you?limit=50', { as: 'ali' })).body);
    assert.ok(!all.includes(ancient.id), '30 günden eski gelmez');
    // 80 saatlik gönderinin skoru tazeden yüksek ama 72 saatlik bölümden sonra gelir.
    assert.deepEqual(all.filter(id => [popular.id, fresh.id, day.id, old.id, tenDays.id].includes(id)),
      [popular.id, fresh.id, day.id, old.id, tenDays.id]);

    const seen = [];
    let cursor = '';
    do {
      const page = (await api.call('GET', `/v1/feed/for-you?limit=2${cursor ? `&cursor=${cursor}` : ''}`, { as: 'ali' })).body;
      seen.push(...ids(page));
      cursor = page.nextCursor;
    } while (cursor);
    assert.deepEqual(seen, all);
    assert.equal((await api.call('GET', '/v1/feed/for-you?cursor=bozuk', { as: 'ali' })).status, 400);
  });

  it('sessize alınan kişi ve etiket akıştan düşer, doğrudan açılış sürer; geri alınır', async () => {
    const tagged = await post(api.call, 'baran', 'spoiler kaçıyor #kırıkcamlar');
    const plain = await post(api.call, 'mert', 'mert yazdı');
    await api.call('POST', '/v1/mutes', { as: 'ali', body: { tag: '#KırıkCamlar' } });
    await api.call('POST', '/v1/mutes', { as: 'ali', body: { userId: 'mert' } });
    const feed = ids((await api.call('GET', '/v1/feed/for-you?limit=50', { as: 'ali' })).body);
    assert.ok(!feed.includes(tagged.id) && !feed.includes(plain.id));
    assert.equal((await api.call('GET', `/v1/posts/${plain.id}`, { as: 'ali' })).status, 200);
    const mutes = (await api.call('GET', '/v1/mutes', { as: 'ali' })).body;
    assert.deepEqual([mutes.users[0].user.id, mutes.tags[0].tag], ['mert', 'kırıkcamlar']);
    await api.call('DELETE', '/v1/mutes?userId=mert', { as: 'ali' });
    assert.ok(ids((await api.call('GET', '/v1/feed/for-you?limit=50', { as: 'ali' })).body).includes(plain.id));
    assert.equal((await api.call('POST', '/v1/mutes', { as: 'ali', body: { userId: 'ali' } })).status, 400);
  });
});

describe('Takip', () => {
  it('takip edilenin gönderisi, yeniden paylaşımı ve pano gönderileri kronolojik', async () => {
    const ecePost = await post(api.call, 'ece', 'ece yazdı');
    const suPost = await post(api.call, 'su', 'su yazdı');
    await api.call('POST', `/v1/posts/${suPost.id}/repost`, { as: 'ece' });
    await seed.board(pool, 'b1', 'baran', 'ece');           // takip edilenin panosuna
    await seed.board(pool, 'b2', 'ece', 'baran');           // takip edilen başkasının panosuna
    await seed.board(pool, 'b3', 'baran', 'su');            // ilgisiz: görünmez
    const page = (await api.call('GET', '/v1/feed/following', { as: 'ali' })).body;
    const keys = page.items.map(item => item.key);
    assert.deepEqual(keys.slice(0, 4), ['b:b2', 'b:b1', `r:${suPost.id}:ece`, `p:${ecePost.id}`]);
    assert.ok(!keys.includes('b:b3') && !keys.includes(`p:${suPost.id}`));
    const repost = page.items.find(item => item.type === 'repost');
    assert.equal(repost.by.id, 'ece');
    assert.equal(repost.post.viewer.reposted, false);
  });

  it('new-count: kendi gönderin sayılmaz, avatar en fazla 3', async () => {
    const since = new Date().toISOString();
    await post(api.call, 'ali', 'benim');
    await post(api.call, 'ece', 'yeni 1');
    await post(api.call, 'ece', 'yeni 2');
    const following = (await api.call('GET', `/v1/feed/new-count?tab=following&since=${since}`, { as: 'ali' })).body;
    assert.equal(following.count, 2);
    assert.deepEqual(following.authors.map(a => a.id), ['ece']);
    const forYou = (await api.call('GET', `/v1/feed/new-count?since=${since}`, { as: 'ali' })).body;
    assert.equal(forYou.count, 2);
  });

  it('aynı gönderi bir kez, en yeni olayıyla; paylaşan takip edilen sayısı', async () => {
    const target = await post(api.call, 'ece', 'tekrar etmemeli');
    const keysOf = async () => (await api.call('GET', '/v1/feed/following', { as: 'ali' })).body.items
      .filter(item => item.post?.id === target.id);
    assert.deepEqual((await keysOf()).map(item => item.key), [`p:${target.id}`]);

    await seed.follow(pool, 'ali', 'mert');
    await api.call('POST', `/v1/posts/${target.id}/repost`, { as: 'mert' });
    await api.call('POST', `/v1/posts/${target.id}/repost`, { as: 'baran' }); // takip edilmiyor: sayılmaz
    let items = await keysOf();
    assert.deepEqual(items.map(item => item.key), [`r:${target.id}:mert`]);
    assert.equal(items[0].others, 0);

    await seed.follow(pool, 'ali', 'su');
    await api.call('POST', `/v1/posts/${target.id}/repost`, { as: 'su' });
    items = await keysOf();
    assert.deepEqual(items.map(item => item.key), [`r:${target.id}:su`]);
    assert.equal(items[0].others, 1);

    // Balon da aynı gönderiyi bir kez sayar.
    const since = new Date(Date.now() - 60_000).toISOString();
    const count = (await api.call('GET', `/v1/feed/new-count?tab=following&since=${since}`, { as: 'ali' })).body;
    const fresh = (await api.call('GET', '/v1/feed/following', { as: 'ali' })).body.items
      .filter(item => new Date(item.at ?? item.post?.createdAt ?? item.board?.createdAt) > new Date(since)
        && (item.by?.id ?? item.post?.author.id ?? item.board?.author.id) !== 'ali');
    assert.equal(count.count, fresh.length);
  });
});

describe('etkileşim', () => {
  it('beğeni ve yeniden paylaşım idempotent', async () => {
    const p = await post(api.call, 'ece', 'beğen');
    for (let i = 0; i < 2; i++) await api.call('POST', `/v1/posts/${p.id}/like`, { as: 'ali' });
    assert.deepEqual((await api.call('POST', `/v1/posts/${p.id}/like`, { as: 'su' })).body, { active: true, count: 2 });
    await api.call('DELETE', `/v1/posts/${p.id}/like`, { as: 'ali' });
    assert.deepEqual((await api.call('DELETE', `/v1/posts/${p.id}/like`, { as: 'ali' })).body, { active: false, count: 1 });
  });

  it('anket: tek oy, değiştirilemez, süresi bitince kapanır', async () => {
    const poll = await post(api.call, 'ece', { body: 'Anahtar kimde?', poll: { options: ['Nehir', 'Kerem', 'İkisi'], durationHours: 24 } });
    assert.equal((await api.call('POST', `/v1/posts/${poll.id}/vote`, { as: 'ali', body: { option: 1 } })).body.myVote, 1);
    assert.equal((await api.call('POST', `/v1/posts/${poll.id}/vote`, { as: 'ali', body: { option: 0 } })).status, 409);
    assert.equal((await api.call('POST', `/v1/posts/${poll.id}/vote`, { as: 'su', body: { option: 3 } })).status, 400);
    const seen = (await api.call('GET', `/v1/posts/${poll.id}`, { as: 'ali' })).body.post.poll;
    assert.deepEqual([seen.totalVotes, seen.myVote, seen.options[1].votes], [1, 1, 1]);
    await pool.query('UPDATE posts SET poll_ends_at = now() - interval \'1 minute\' WHERE id = $1', [Number(poll.id)]);
    assert.equal((await api.call('POST', `/v1/posts/${poll.id}/vote`, { as: 'su', body: { option: 0 } })).status, 409);
  });
});

describe('etiketler, Teoriler, olay kartları', () => {
  it('Gündem son 24 saat, tür en sık bağlı hikâyeden; etiket sayfası başlığı', async () => {
    await post(api.call, 'su', { body: '#sontren bilet', chapterLink: { storyId: 's1', chapterId: 'c1' } });
    await post(api.call, 'baran', '#sontren durak');
    const old = await post(api.call, 'ece', '#sontren eski');
    await pool.query('UPDATE post_tags SET created_at = now() - interval \'2 days\' WHERE post_id = $1', [Number(old.id)]);
    const trend = (await api.call('GET', '/v1/tags/trending')).body.items.find(item => item.tag === 'sontren');
    assert.deepEqual([trend.posts24h, trend.totalPosts, trend.category], [2, 3, 'mystery']);
    const page = (await api.call('GET', '/v1/tags/SonTren?sort=new')).body;
    assert.deepEqual([page.tag.name, page.tag.totalPosts, page.items.length], ['sontren', 3, 3]);
  });

  it('Teoriler: yazar beğendi süzgeci, bölüm başına sayı', async () => {
    const liked = await post(api.call, 'ali', { body: 'kız makinistin', chapterLink: { storyId: 's1', chapterId: 'c2', spoiler: true, theory: true } });
    await post(api.call, 'su', { body: 'bilet görevlisi', chapterLink: { storyId: 's1', chapterId: 'c3', spoiler: true, theory: true } });
    await api.call('POST', `/v1/posts/${liked.id}/like`, { as: 'mert' });
    const all = (await api.call('GET', '/v1/stories/s1/theories')).body;
    const byAuthor = (await api.call('GET', '/v1/stories/s1/theories?filter=author_liked')).body;
    assert.equal(all.total, 2);
    assert.deepEqual(all.chapters, [{ number: 2, count: 1 }, { number: 3, count: 1 }]);
    assert.deepEqual(ids(byAuthor), [liked.id]);
    assert.equal(byAuthor.items[0].post.authorLiked, true);
  });

  it('olay kartı: tekil, hikâye gizlenince düşer; profilde görünür', async () => {
    const event = { authorId: 'mert', type: 'new_chapter', key: 'new_chapter:s1:c3', storyId: 's1', chapterId: 'c3' };
    await insertEvents(pool, [event, event]);
    const { rows } = await pool.query("SELECT id FROM posts WHERE kind = 'event'");
    assert.equal(rows.length, 1);
    const card = (await api.call('GET', `/v1/posts/${rows[0].id}`)).body.post;
    assert.deepEqual([card.eventType, card.chapter.number, card.chapter.title, card.story.id], ['new_chapter', 3, 'Bölüm 3', 's1']);
    assert.ok((await api.call('GET', '/v1/users/mert/posts')).body.items.some(item => item.post?.id === card.id));
    await pool.query("UPDATE stories SET is_hidden = true WHERE id = 's1'");
    assert.equal((await api.call('GET', `/v1/posts/${rows[0].id}`)).status, 404);
  });
});
