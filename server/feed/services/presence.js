// "Şu an okuyor" (v4 Faz 3, §3). Okuyucu dakikada bir sinyal yollar; sayı son
// 90 saniyedeki okurlardır (sinyal aralığı 60 sn + gecikme payı). Sinyali kesilen
// okur 90 sn + 15 sn önbellekle en geç ~105 sn'de, yani 2 dakika içinde düşer.
// Yazarın kendisi ve yazarla arasında engel olan okur sayılmaz, misafir sinyal
// yollayamaz. Eşiğin altındaki hikâye yanıtta hiç yer almaz (0, 1, 2 ayırt
// edilemez; "N kişi bekliyor" ile aynı kural). Kimin okuduğu hiçbir uçtan dönmez.
import { BadRequest } from '../lib/cursor.js';
import { notBlocked } from '../lib/visibility.js';
import { HttpError } from './createPost.js';
import { WAITING_THRESHOLD } from './nextChapter.js';
import { readableStory } from './readerAccess.js';

export const PRESENCE_THRESHOLD = WAITING_THRESHOLD;
const MAX_STORIES = 50;
const CACHE_MS = 15_000;
const WINDOW = "interval '90 seconds'";
// Aynı okurun art arda sinyalleri (yeniden bağlanma, hızlı ön/arka plan) satırı
// 20 sn'den sık güncellemez; hız sınırı ayrıca uçta (limits.presence).
const MIN_BEAT = "interval '20 seconds'";

export async function beat(pool, viewer, storyId) {
  const story = await readableStory(pool, storyId, viewer);
  if (!story) throw new HttpError(404, 'story_not_found');
  if (story.author_id === viewer) return;
  await pool.query(
    `INSERT INTO presence (story_id, user_id) VALUES ($1, $2)
     ON CONFLICT (story_id, user_id) DO UPDATE SET seen_at = now()
     WHERE presence.seen_at < now() - ${MIN_BEAT}`, [storyId, viewer]);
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
 * Sayımlar 15 sn bellekte tutulur (hikâye başına, izleyiciden bağımsız). Yazarla
 * arasında engel olan okur sayılmaz (sinyal anında engel yoksa da). İzleyiciye
 * göre süzme yapılmaz: sayı kişi göstermez ve izleyiciye göre değişen sayı,
 * engellenen birinin okuyup okumadığını farkla ele verirdi. Gizli/yayında
 * olmayan hikâye aynada olmadığı için sayılmaz.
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
           LEFT JOIN presence p ON p.story_id = s.id AND p.seen_at > now() - ${WINDOW}
                               AND p.user_id <> s.author_id
                               AND ${notBlocked('s.author_id', 'p.user_id')}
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
