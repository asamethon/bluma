// Yayın anı ve anket süresi: izleyicilere kişi başına TEK bildirim (karar §10-13).
//   releaseChapter     sync'in `new_chapter` olayında: hikâyenin açık anketleri kapanır,
//                      hatırlatmalar ve kapanan anketlerin "Haber ver"leri bildirilir.
//                      Plan hâlâ duruyorsa (yazar eski sürümle BAŞKA bölüm yayınladı) o
//                      planın hatırlatmaları silinmez, planlı bölüm yayınlanınca bildirilir.
//   postponeChapter    sync'in `chapter_postponed` olayında (Faz 4): Hatırlat diyenlere
//                      "ertelendi", satırlar silinir. Susturma süzmez (karar 11).
//   closeExpiredPolls  saatlik iş: 30 günü dolan anketler kapanır, "Haber ver"ler bildirilir.
// Satırlar aynı transaction'da silinir; bildirim commit'ten sonra yazılır (yazılamazsa
// günlüğe düşer, tekrar denenmez). Bildirim kimlikleri deterministik: olay ikinci kez
// işlense bile aynı kişiye ikinci bildirim yazılmaz (readerNotices.js).
import { withTransaction } from '../db.js';
import { chapterPosition } from '../lib/serialize.js';
import { POLL_LIFETIME } from './chapterPolls.js';
import { collapseWatchers, readerNotice } from './readerNotices.js';

/** Yazarla arasında engel olan izleyiciler bildirim almaz. */
async function withoutBlocked(db, authorId, rows) {
  if (!rows.length) return rows;
  const { rows: blocked } = await db.query(
    `SELECT CASE WHEN blocker_id = $1 THEN blocked_id ELSE blocker_id END AS user_id FROM blocks
      WHERE (blocker_id = $1 AND blocked_id = ANY ($2)) OR (blocked_id = $1 AND blocker_id = ANY ($2))`,
    [authorId, rows.map(row => row.user_id)]);
  const skip = new Set(blocked.map(row => row.user_id));
  return rows.filter(row => !skip.has(row.user_id));
}

async function send(notifier, notices) {
  if (!notices.length) return 0;
  try {
    await notifier.readerNotices(notices);
  } catch (error) {
    console.error('[reader] bildirim yazılamadı:', error.message);
  }
  return notices.length;
}

/**
 * `event`: sync/events.js'in new_chapter olayı ({ storyId, chapterId }); `story`: hikâyenin
 * YENİ ayna satırı (kancalar satır yazılmadan önce çalışır, tablodaki satır henüz eski).
 * Dönen: bildirim sayısı.
 */
export async function releaseChapter(pool, notifier, event, story) {
  const notices = await withTransaction(pool, async tx => {
    const { rows: closed } = await tx.query(
      `UPDATE chapter_polls SET closed_at = now()
        WHERE story_id = $1 AND closed_at IS NULL AND chapter_id IS DISTINCT FROM $2
       RETURNING chapter_id`, [event.storyId, event.chapterId]);
    const { rows: watchers } = await tx.query(
      `DELETE FROM chapter_watchers
        WHERE story_id = $1 AND ((reason = 'reminder' AND chapter_id IS DISTINCT FROM $3)
                                 OR (reason = 'poll_result' AND chapter_id = ANY ($2)))
       RETURNING user_id, reason, chapter_id`,
      [event.storyId, closed.map(row => row.chapter_id), story.next_chapter_id ?? null]);
    return collapseWatchers(await withoutBlocked(tx, story.author_id, watchers), {
      storyId: event.storyId,
      authorId: story.author_id,
      story: story.title,
      publishedChapterId: event.chapterId,
      chapterNumber: chapterPosition(story.chapter_ids, story.chapters_count, event.chapterId) ?? story.chapters_count,
      positionOf: id => chapterPosition(story.chapter_ids, story.chapters_count, id),
    });
  });
  return send(notifier, notices);
}

/** `event`: { storyId, chapterId (iptal edilen plan), publishAt }; `story`: YENİ ayna satırı. */
export async function postponeChapter(pool, notifier, event, story) {
  const { rows } = await pool.query(
    `DELETE FROM chapter_watchers WHERE story_id = $1 AND chapter_id = $2 AND reason = 'reminder'
     RETURNING user_id`, [event.storyId, event.chapterId]);
  const key = `${event.chapterId}-${event.publishAt instanceof Date ? Math.floor(event.publishAt.getTime() / 1000) : 0}`;
  const notices = (await withoutBlocked(pool, story.author_id, rows))
    .filter(row => row.user_id !== story.author_id)
    .map(row => readerNotice({ userId: row.user_id, authorId: story.author_id, type: 'chapter_postponed',
      storyId: event.storyId, chapterId: event.chapterId, story: story.title, key }));
  return send(notifier, notices);
}

export async function closeExpiredPolls(pool, notifier) {
  const notices = await withTransaction(pool, async tx => {
    const { rows: closed } = await tx.query(
      `UPDATE chapter_polls SET closed_at = now()
        WHERE closed_at IS NULL AND created_at < now() - ${POLL_LIFETIME}
       RETURNING chapter_id, story_id`);
    const result = [];
    for (const poll of closed) {
      const { rows: watchers } = await tx.query(
        `DELETE FROM chapter_watchers WHERE chapter_id = $1 AND reason = 'poll_result'
         RETURNING user_id, reason, chapter_id`, [poll.chapter_id]);
      const { rows: [story] } = await tx.query(
        'SELECT author_id, title, chapter_ids, chapters_count FROM stories WHERE id = $1', [poll.story_id]);
      if (!story || !watchers.length) continue;
      result.push(...collapseWatchers(await withoutBlocked(tx, story.author_id, watchers), {
        storyId: poll.story_id, authorId: story.author_id, story: story.title, publishedChapterId: null,
        positionOf: id => chapterPosition(story.chapter_ids, story.chapters_count, id),
      }));
    }
    return result;
  });
  return send(notifier, notices);
}
