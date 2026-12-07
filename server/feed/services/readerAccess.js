// Okuyucu uçlarının ortak erişim kuralı: hikâye aynada (yani yayında), gizli
// değil ve izleyici ile yazar arasında iki yönlü engel yok. Misafir (viewer
// null) engellenmiş sayılmaz.
import { notBlocked } from '../lib/visibility.js';

/** Okunabilir hikâyenin satırı ya da null. */
export async function readableStory(db, storyId, viewer) {
  const { rows: [story] } = await db.query(
    `SELECT s.id, s.author_id, s.title, s.chapter_ids, s.chapters_count,
            s.next_chapter_id, s.next_chapter_at, s.next_chapter_premiere
       FROM stories s
      WHERE s.id = $1 AND NOT s.is_hidden AND ${notBlocked('s.author_id', '$2')}`,
    [storyId, viewer]);
  return story ?? null;
}
