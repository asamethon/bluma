// Yazar tarafı okur uçları (v4 Faz 4, docs/V4-FAZ4-PLANI.md §4, §7).
//   recordFinish   okur bölüm sonuna geldi (ChapterEnd görünür). Yalnız yayındaki bölüm
//                  (`chapter_ids` içinde); yeniden okuma 6 saatte en çok +1 sayılır. Prömiyer
//                  sohbet kapısı, İlk okurlar (PR 4.8) ve Sadık Okur (PR 4.11) bu kayıttan.
//                  `premiere` bayrağı açıkken ve bölümün prömiyer penceresindeyse yanıtta
//                  `firstReaderRank` (1-50; services/premieres.js) de döner.
//   soundtrack     hikâyenin yayındaki bölümlerinin şarkıları, bölüm sırasıyla
//                  (chapter_extras_mirror, sync aynası).
import { chapterPosition } from '../lib/serialize.js';
import { HttpError } from './createPost.js';
import { assignFirstReader } from './premieres.js';
import { readableStory } from './readerAccess.js';

const REREAD_GAP = "interval '6 hours'";

export async function recordFinish(pool, viewer, chapterId, storyId, { premiere = false } = {}) {
  const result = await saveFinish(pool, viewer, chapterId, storyId);
  if (!premiere || !result.finished) return { finishCount: result.finishCount };
  const rank = await assignFirstReader(pool, viewer, chapterId);
  return rank ? { finishCount: result.finishCount, firstReaderRank: rank } : { finishCount: result.finishCount };
}

async function saveFinish(pool, viewer, chapterId, storyId) {
  const story = await readableStory(pool, storyId, viewer);
  if (!story || !story.chapter_ids.includes(chapterId)) throw new HttpError(404, 'chapter_not_found');
  // Yazarın kendi bölümünü bitirmesi sayılmaz (sıralamalara girmez).
  if (story.author_id === viewer) return { finishCount: 0, finished: false };
  const { rows: [row] } = await pool.query(
    `INSERT INTO chapter_finishes (story_id, chapter_id, user_id) VALUES ($1, $2, $3)
     ON CONFLICT (chapter_id, user_id) DO UPDATE
        SET finish_count = chapter_finishes.finish_count + 1, last_finished_at = now()
      WHERE chapter_finishes.last_finished_at < now() - ${REREAD_GAP}
     RETURNING finish_count`, [storyId, chapterId, viewer]);
  if (row) return { finishCount: row.finish_count, finished: true };
  const { rows: [current] } = await pool.query(
    'SELECT finish_count FROM chapter_finishes WHERE chapter_id = $1 AND user_id = $2', [chapterId, viewer]);
  return { finishCount: current?.finish_count ?? 1, finished: true };
}

export async function soundtrack(pool, viewer, storyId) {
  const story = await readableStory(pool, storyId, viewer);
  if (!story) throw new HttpError(404, 'story_not_found');
  const { rows } = await pool.query(
    `SELECT chapter_id, song FROM chapter_extras_mirror
      WHERE story_id = $1 AND song IS NOT NULL AND chapter_id = ANY ($2)`, [storyId, story.chapter_ids]);
  const songs = rows
    .map(row => ({ chapterId: row.chapter_id,
      number: chapterPosition(story.chapter_ids, story.chapters_count, row.chapter_id), song: row.song }))
    .filter(item => item.number !== null)
    .sort((a, b) => a.number - b.number);
  return { songs };
}
