// Sadık Okur geçmişi dolumu (PR 4.11, karar §12-5): okuma ilerlemesinden tahmini bitişler,
// kuru sayım, tekrar çalıştırılabilirlik, sonraki gecelik turun bildirimsiz olması.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { applyBackfill, countNew, estimateFinishedChapters, planBackfill } from '../services/finishBackfill.js';
import { runLoyalNight } from '../services/loyalRanking.js';
import { seed, setupDb } from './helpers.js';

const IDS = ['a', 'b', 'c', 'd'];

describe('bitiş dolumu', () => {
  let pool;
  before(async () => {
    pool = await setupDb();
    for (const id of ['yazar', 'r1', 'r2', 'r3']) await seed.user(pool, id);
    await seed.story(pool, 's1', 'yazar', { chapters: IDS });
  });
  after(() => pool.end());

  it('tahmin: önceki bölümler bitmiş, %90 sonrası durduğu bölüm de; kalıcı kimlik sıradan önce', () => {
    assert.deepEqual(estimateFinishedChapters({ chapterIndex: 2, scrollRatio: 0.4 }, IDS), ['a', 'b']);
    assert.deepEqual(estimateFinishedChapters({ chapterIndex: 2, scrollRatio: 0.95 }, IDS), ['a', 'b', 'c']);
    assert.deepEqual(estimateFinishedChapters({ chapterIndex: 0, chapterId: 'd', scrollRatio: 1 }, IDS), IDS);
    assert.deepEqual(estimateFinishedChapters({ chapterIndex: 9, scrollRatio: 0 }, IDS), ['a', 'b', 'c'], 'sıra taşarsa son bölüm');
    assert.deepEqual(estimateFinishedChapters({ chapterIndex: 0, scrollRatio: 0.1 }, IDS), []);
    assert.deepEqual(estimateFinishedChapters({}, []), []);
  });

  it('kuru sayım, yazma, ikinci koşu hiçbir şey eklemez; gerçek kayda dokunmaz', async () => {
    await pool.query("INSERT INTO chapter_finishes (story_id, chapter_id, user_id, finish_count) VALUES ('s1', 'a', 'r1', 3)");
    const at = new Date('2026-11-01T10:00:00Z');
    const progress = [
      { userId: 'r1', storyId: 's1', data: { chapterIndex: 3, scrollRatio: 1, updatedAt: at } },
      { userId: 'r2', storyId: 's1', data: { chapterIndex: 3, scrollRatio: 0.2, updatedAt: at } },
      { userId: 'r3', storyId: 's1', data: { chapterIndex: 0, scrollRatio: 0 } },
      { userId: 'yazar', storyId: 's1', data: { chapterIndex: 3, scrollRatio: 1 } },
      { userId: 'silinmis', storyId: 's1', data: { chapterIndex: 3, scrollRatio: 1 } },
      { userId: 'r1', storyId: 'yok', data: { chapterIndex: 3, scrollRatio: 1 } },
    ];
    const { rows, skipped } = await planBackfill(pool, progress);
    assert.deepEqual(skipped, { story: 1, user: 1, author: 1, empty: 1 });
    assert.equal(rows.length, 7);
    assert.deepEqual(await countNew(pool, rows), { rows: 6, stories: 1, users: 2 });
    await pool.query('UPDATE loyal_job_state SET silent_next = false');
    assert.equal(await applyBackfill(pool, rows), 6);
    assert.equal(await applyBackfill(pool, rows), 0);
    assert.deepEqual(await countNew(pool, rows), { rows: 0, stories: 0, users: 0 });
    const { rows: [real] } = await pool.query("SELECT finish_count FROM chapter_finishes WHERE chapter_id = 'a' AND user_id = 'r1'");
    assert.equal(real.finish_count, 3);
    const { rows: [estimated] } = await pool.query(
      "SELECT first_finished_at FROM chapter_finishes WHERE chapter_id = 'b' AND user_id = 'r2'");
    assert.equal(estimated.first_finished_at.toISOString(), at.toISOString());
  });

  it('dolumdan sonraki gece bildirimsiz', async () => {
    const sent = [];
    const result = await runLoyalNight({ pool, flags: { loyalReaders: true },
      notifier: { readerNotices: async list => { sent.push(...list); return { created: list.length, failed: 0 }; } } });
    assert.equal(result.silent, true);
    assert.equal(result.listed, 2);
    assert.equal(sent.length, 0);
  });
});
