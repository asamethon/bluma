// İzinler ve görünürlük: gizli hesap, engel, yanıt izni, silme, misafir.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { ids, post, seed, setupDb, startApp } from './helpers.js';

let pool;
let api;

before(async () => {
  pool = await setupDb();
  api = await startApp(pool);
  for (const id of ['ali', 'ece', 'gizli', 'kaan', 'mert']) await seed.user(pool, id, { private: id === 'gizli' });
  await seed.follow(pool, 'ece', 'gizli');
  await seed.block(pool, 'kaan', 'ali');
  await seed.story(pool, 's1', 'mert');
});
after(async () => { await api.close(); await pool.end(); });

describe('gizli hesap (yalnız onaylı takipçiler, yalnız Takip ve doğrudan açılış)', () => {
  let secret;
  before(async () => { secret = await post(api.call, 'gizli', 'gizli gönderi #sır'); });

  it('takipçi Takip\'te ve detayda görür', async () => {
    assert.ok(ids((await api.call('GET', '/v1/feed/following', { as: 'ece' })).body).includes(secret.id));
    assert.equal((await api.call('GET', `/v1/posts/${secret.id}`, { as: 'ece' })).status, 200);
  });
  it('Senin İçin, etiket ve Gündem\'de hiç yok (takipçiye de)', async () => {
    assert.ok(!ids((await api.call('GET', '/v1/feed/for-you', { as: 'ece' })).body).includes(secret.id));
    assert.equal((await api.call('GET', '/v1/tags/sır', { as: 'ece' })).body.items.length, 0);
    assert.ok(!(await api.call('GET', '/v1/tags/trending', { as: 'ece' })).body.items.some(t => t.tag === 'sır'));
  });
  it('takipçi olmayan ve misafir göremez', async () => {
    assert.equal((await api.call('GET', `/v1/posts/${secret.id}`, { as: 'ali' })).status, 404);
    assert.equal((await api.call('GET', `/v1/posts/${secret.id}`)).status, 404);
    assert.equal((await api.call('GET', '/v1/users/gizli/posts', { as: 'ali' })).status, 403);
    assert.equal((await api.call('POST', `/v1/posts/${secret.id}/like`, { as: 'ali' })).status, 404);
  });
});

describe('engel iki yönlü', () => {
  it('engelleyen de engellenen de göremez, beğenemez, yanıtlayamaz', async () => {
    const byAli = await post(api.call, 'ali', 'ali yazdı');
    const byKaan = await post(api.call, 'kaan', 'kaan yazdı');
    assert.equal((await api.call('GET', `/v1/posts/${byAli.id}`, { as: 'kaan' })).status, 404);
    assert.equal((await api.call('GET', `/v1/posts/${byKaan.id}`, { as: 'ali' })).status, 404);
    assert.ok(!ids((await api.call('GET', '/v1/feed/for-you', { as: 'kaan' })).body).includes(byAli.id));
    assert.equal((await api.call('POST', `/v1/posts/${byAli.id}/like`, { as: 'kaan' })).status, 404);
    assert.equal((await api.call('POST', '/v1/posts', { as: 'kaan', body: { body: 'x', replyTo: byAli.id } })).status, 404);
    // Engel dışındaki herkes görür.
    assert.equal((await api.call('GET', `/v1/posts/${byAli.id}`, { as: 'ece' })).status, 200);
  });
});

describe('yanıt izni ve ağaç', () => {
  it('Takip ettiklerim: yalnız yazarın takip ettikleri yanıtlar', async () => {
    await seed.follow(pool, 'mert', 'ece');
    const root = await post(api.call, 'mert', { body: 'yalnız takip', replyPolicy: 'following' });
    assert.equal(root.canReply, true);
    assert.equal((await api.call('GET', `/v1/posts/${root.id}`, { as: 'ali' })).body.post.canReply, false);
    assert.equal((await api.call('POST', '/v1/posts', { as: 'ali', body: { body: 'x', replyTo: root.id } })).status, 403);
    assert.equal((await api.call('POST', '/v1/posts', { as: 'ece', body: { body: 'x', replyTo: root.id } })).status, 201);
  });
  it('Bahsettiklerim: yalnız @bahsedilenler', async () => {
    const root = await post(api.call, 'mert', { body: '@ece ne düşünüyorsun?', replyPolicy: 'mentioned' });
    assert.equal((await api.call('POST', '/v1/posts', { as: 'ali', body: { body: 'x', replyTo: root.id } })).status, 403);
    assert.equal((await api.call('POST', '/v1/posts', { as: 'ece', body: { body: 'x', replyTo: root.id } })).status, 201);
  });
  it('3. seviye 2.\'ye düşer, üst yanıtın yazarı bahsedilir; sayaçlar ve bölüm bağı miras', async () => {
    const root = await post(api.call, 'mert', { body: 'teori', chapterLink: { storyId: 's1', chapterId: 'c2', spoiler: true, theory: true } });
    const r1 = await post(api.call, 'ece', { body: 'bir', replyTo: root.id });
    const r2 = await post(api.call, 'ali', { body: 'iki', replyTo: r1.id });
    const r3 = await post(api.call, 'ece', { body: 'üç', replyTo: r2.id });
    assert.deepEqual([r1.depth, r2.depth, r3.depth], [1, 2, 2]);
    assert.equal(r3.parentId, r1.id);
    assert.deepEqual(r3.mentions.map(m => m.id), ['ali']);
    assert.equal(r3.chapterLink.chapterId, 'c2');
    assert.equal(r3.chapterLink.chapterNumber, 2);
    assert.equal(r3.spoiler, true);
    assert.equal(r3.theory, false);
    const detail = (await api.call('GET', `/v1/posts/${root.id}`)).body.post;
    assert.equal(detail.counts.replies, 3);
    const replies = (await api.call('GET', `/v1/posts/${root.id}/replies`)).body;
    assert.equal(replies.items[0].replies.length, 2);
    assert.equal(replies.items[0].post.counts.replies, 2);
  });
  it('olmayan bölüme bağlanılamaz', async () => {
    const res = await api.call('POST', '/v1/posts', { as: 'ali', body: { body: 'x', chapterLink: { storyId: 's1', chapterId: 'yok' } } });
    assert.equal(res.status, 422);
  });
});

describe('silme ve misafir', () => {
  it('yalnız yazar siler; silinen görünmez, alıntısı "artık yok" olur, sayaçlar düşer', async () => {
    const original = await post(api.call, 'ece', 'alıntılanacak');
    const quote = await post(api.call, 'ali', { body: 'katılıyorum', quotedPostId: original.id });
    const reply = await post(api.call, 'ali', { body: 'yanıt', replyTo: original.id });
    assert.equal((await api.call('GET', `/v1/posts/${original.id}`)).body.post.counts.quotes, 1);
    assert.equal((await api.call('DELETE', `/v1/posts/${original.id}`, { as: 'ali' })).status, 403);
    assert.equal((await api.call('DELETE', `/v1/posts/${reply.id}`, { as: 'ali' })).status, 204);
    assert.equal((await api.call('GET', `/v1/posts/${original.id}`)).body.post.counts.replies, 0);
    assert.equal((await api.call('DELETE', `/v1/posts/${original.id}`, { as: 'ece' })).status, 204);
    assert.equal((await api.call('GET', `/v1/posts/${original.id}`)).status, 404);
    assert.equal((await api.call('GET', `/v1/posts/${quote.id}`)).body.post.quotedPost.unavailable, true);
  });
  it('misafir okur ama yazamaz; bozuk token misafir sayılmaz', async () => {
    assert.equal((await api.call('GET', '/v1/feed/for-you')).status, 200);
    assert.equal((await api.call('GET', '/v1/feed/following')).status, 401);
    assert.equal((await api.call('POST', '/v1/posts', { body: { body: 'x' } })).status, 401);
    assert.equal((await api.call('GET', '/v1/feed/for-you', { as: 'bad' })).status, 401);
  });
});
