// "Şu an okuyor" (v4 Faz 3, §3). Okuyucu dakikada bir sinyal yollar; sayı son
// 2 dakikadaki okurlardır. Yazarın kendisi sayılmaz, misafir sinyal yollayamaz.
// 3'ün altındaki hikâye yanıtta hiç yer almaz. Kimin okuduğu hiçbir uçtan dönmez.
import { BadRequest } from '../lib/cursor.js';
import { HttpError } from './createPost.js';
import { readableStory } from './readerAccess.js';

export const PRESENCE_THRESHOLD = 3;
const MAX_STORIES = 50;
const CACHE_MS = 15_000;

export async function beat(pool, viewer, storyId) {
  const story = await readableStory(pool, storyId, viewer);
  if (!story) throw new HttpError(404, 'story_not_found');
  if (story.author_id === viewer) return;
  await pool.query(
    `INSERT INTO presence (story_id, user_id) VALUES ($1, $2)
     ON CONFLICT (story_id, user_id) DO UPDATE SET seen_at = now()`, [storyId, viewer]);
}

export async function leave(pool, viewer, storyId) {
  await pool.query('DELETE FROM presence WHERE story_id = $1 AND user_id = $2', [storyId, viewer]);
}

/** `a,b,c` → benzersiz kimlikler (≤50). */
export function parseStoryIds(value) {
  const ids = [...new Set(String(value ?? '').split(',').map(id => id.trim()).filter(Boolean))];
  if (!ids.length || ids.length > MAX_STORIES || ids.some(id => id.length > 128)) throw new BadRequest('bad_story_ids');
  return ids;
}

/**
 * Sayımlar 15 sn bellekte tutulur (hikâye başına). Engel süzmesi yok: sayı
 * kişi göstermez; gizli/yayında olmayan hikâye aynada olmadığı için sayılmaz.
 */
export function createPresenceCounter(now = () => Date.now()) {
  const cache = new Map();
  return async function counts(pool, storyIds) {
    const fresh = new Map();
    const missing = [];
    for (const id of storyIds) {
      const hit = cache.get(id);
      if (hit && now() - hit.at < CACHE_MS) fresh.set(id, hit.count);
      else missing.push(id);
    }
    if (missing.length) {
      const { rows } = await pool.query(
        `SELECT s.id, count(p.user_id) AS readers
           FROM stories s
           LEFT JOIN presence p ON p.story_id = s.id AND p.seen_at > now() - interval '2 minutes'
                               AND p.user_id <> s.author_id
          WHERE s.id = ANY ($1) AND NOT s.is_hidden
          GROUP BY s.id`, [missing]);
      const found = new Map(rows.map(row => [row.id, row.readers]));
      for (const id of missing) {
        const count = found.get(id) ?? 0;
        cache.set(id, { count, at: now() });
        fresh.set(id, count);
      }
      if (cache.size > 5000) cache.clear();
    }
    const result = {};
    for (const [id, count] of fresh) if (count >= PRESENCE_THRESHOLD) result[id] = count;
    return { counts: result };
  };
}
