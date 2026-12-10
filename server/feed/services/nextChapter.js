// Planlı sonraki bölüm: "N kişi bekliyor" ve "Hatırlat" (v4 Faz 3, §7).
// Sayı 3'ün altındaysa ne sayı ne avatar döner (küçük hikâyede kişi tahmin
// edilmesin). Avatarlar yalnız izleyicinin takip ettiklerinden (karar §10-14).
import { userRef } from '../lib/serialize.js';
import { HttpError } from './createPost.js';
import { readableStory } from './readerAccess.js';

export const WAITING_THRESHOLD = 3;

async function plannedStory(db, storyId, viewer) {
  const story = await readableStory(db, storyId, viewer);
  if (!story?.next_chapter_id) throw new HttpError(404, 'no_next_chapter');
  return story;
}

async function waitingView(db, story, viewer) {
  const chapterId = story.next_chapter_id;
  const [{ rows: [{ waiting }] }, { rows: mine }] = await Promise.all([
    db.query(`SELECT count(*) AS waiting FROM chapter_watchers WHERE chapter_id = $1 AND reason = 'reminder'`,
      [chapterId]),
    db.query(`SELECT 1 FROM chapter_watchers WHERE chapter_id = $1 AND user_id = $2 AND reason = 'reminder'`,
      [chapterId, viewer]),
  ]);
  const visible = waiting >= WAITING_THRESHOLD;
  let avatars = [];
  if (visible && viewer) {
    const { rows } = await db.query(
      `SELECT u.id, u.username, u.display_name, u.profile_image
         FROM chapter_watchers w
         JOIN follows f ON f.follower_id = $2 AND f.followee_id = w.user_id
         JOIN users u ON u.id = w.user_id
        WHERE w.chapter_id = $1 AND w.reason = 'reminder'
        ORDER BY w.created_at DESC LIMIT 3`, [chapterId, viewer]);
    avatars = rows.map(row => userRef(row.id, row.username, row.display_name, row.profile_image));
  }
  return {
    chapterId,
    publishAt: story.next_chapter_at?.toISOString() ?? null,
    premiere: story.next_chapter_premiere,
    waiting: visible ? waiting : null,
    waitingAvatars: avatars,
    reminded: mine.length > 0,
    // Geri sayım sunucu saatiyle karşılaştırılır (cihaz saati yanlış olabilir).
    now: new Date().toISOString(),
  };
}

export async function getNextChapter(pool, viewer, storyId) {
  return waitingView(pool, await plannedStory(pool, storyId, viewer), viewer);
}

export async function setReminder(pool, viewer, storyId, on) {
  const story = await plannedStory(pool, storyId, viewer);
  if (on) {
    if (story.author_id === viewer) throw new HttpError(409, 'own_story');
    await pool.query(
      `INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ($1, $2, $3, 'reminder')
       ON CONFLICT DO NOTHING`, [storyId, story.next_chapter_id, viewer]);
  } else {
    await pool.query(`DELETE FROM chapter_watchers WHERE story_id = $1 AND user_id = $2 AND reason = 'reminder'`,
      [storyId, viewer]);
  }
  return waitingView(pool, story, viewer);
}
