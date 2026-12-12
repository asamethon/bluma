// Yayındaki bölüm silinince Soundtrack (v4 Faz 4, cihaz testi hatası): uç yalnız hikâyenin
// chapter_ids listesindeki bölümleri döndürür; aynada kalan eski satır görünmez. chapterExtras
// dokümanı silinince sync satırı ayna tablosundan da kaldırır (keyOf + removeRow).
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { chapterExtrasRow, keyOf, storyRow } from '../sync/mappers.js';
import { removeRow, upsertRow } from '../sync/tables.js';
import { seed, setupDb, startApp } from './helpers.js';

let pool;
let api;
const SONG = { provider: 'itunes', trackId: 42, title: 'Gece Treni', artist: 'Kuzey Sesi',
  artworkUrl: 'https://is1.mzstatic.com/a.jpg', storefront: 'TR' };
const fakeDoc = (id, data, parentId = null) => ({ id, data: () => data, createTime: null, updateTime: null,
  ref: { parent: { parent: parentId ? { id: parentId } : null } } });
const storyDoc = (chapterIds) => fakeDoc('st', { authorId: 'yazar', title: 'Son Tren', isPublished: true,
  chapterIds, chaptersCount: chapterIds.length, chapterTitles: chapterIds.map((_, i) => `Bölüm ${i + 1}`) });
const songs = async () => (await api.call('GET', '/v1/stories/st/soundtrack')).body.songs
  .map(item => [item.chapterId, item.number, item.song.trackId]);

before(async () => {
  pool = await setupDb();
  api = await startApp(pool);
  await seed.user(pool, 'yazar');
  await upsertRow(pool, 'stories', storyRow(storyDoc(['c1', 'c2', 'c3'])));
  for (const [id, trackId] of [['c1', 1], ['c2', 2], ['c3', 3]]) {
    await upsertRow(pool, 'chapter_extras_mirror', chapterExtrasRow(fakeDoc(id, { song: { ...SONG, trackId } }, 'st')));
  }
});
after(async () => { await api.close(); await pool.end(); });

describe('soundtrack: yayındaki bölüm silinince', () => {
  it('önce üç bölümün şarkısı, sırayla', async () => {
    assert.deepEqual(await songs(), [['c1', 1, 1], ['c2', 2, 2], ['c3', 3, 3]]);
  });

  it('bölüm listeden düşünce ayna satırı dursa da görünmez; sıra yeni listeden', async () => {
    await upsertRow(pool, 'stories', storyRow(storyDoc(['c1', 'c3'])));
    assert.deepEqual(await songs(), [['c1', 1, 1], ['c3', 2, 3]]);
    const { rowCount } = await pool.query(`SELECT 1 FROM chapter_extras_mirror WHERE chapter_id = 'c2'`);
    assert.equal(rowCount, 1, 'ekler dokümanı henüz silinmedi');
  });

  it('chapterExtras silinince ayna satırı da kalkar', async () => {
    await removeRow(pool, 'chapter_extras_mirror', keyOf.chapter_extras_mirror(fakeDoc('c2', {}, 'st')));
    const { rowCount } = await pool.query(`SELECT 1 FROM chapter_extras_mirror WHERE chapter_id = 'c2'`);
    assert.equal(rowCount, 0);
    assert.deepEqual(await songs(), [['c1', 1, 1], ['c3', 2, 3]]);
  });

  it('kimlik listesi bölüm sayısıyla uyuşmazsa (eski sürüm yazdı) hiçbir satır uydurulmaz', async () => {
    await pool.query(`UPDATE stories SET chapters_count = 3 WHERE id = 'st'`);
    assert.deepEqual(await songs(), []);
  });
});
