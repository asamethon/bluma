// Planlı yayında yeni bölüm duyurusu: istemcinin `announceStory`'sinin sunucu karşılığı
// (features/notifications/services/storyAnnouncement.ts). Hemen yayında duyuruyu istemci
// yapar; planlı yayında yazarın istemcisi orada olmadığı için burası (scheduledPublish.js).
//
// Alıcılar istemciyle aynı: takipçiler (follows aynası) + "Haber ver" diyen aboneler
// (Firestore subscribers) + hikâyeyi en az MIN_READER_VIEWS kez açan okurlar (Firestore
// views); takipçi olmayan okurlar en çok MAX_READER_RECIPIENTS. Çıkarılanlar: yazar,
// Hatırlat diyenler (onlara chapter_reminder gider, karar 3: ikisi birden gitmez),
// hikâyeyi susturanlar (story_mutes, karar 11) ve yazarla arasında engel olanlar.
// Kimlik deterministik (newChapter_<chapterId>_<uid>): iş yeniden koşsa ikinci bildirim yok.
// Prömiyerli bölümde (ve `premiere` bayrağı açıkken) tür `premiere_started` (PR 4.8): aynı
// alıcılar, "Prömiyer başladı" metni, kimlik premiereStarted_<chapterId>_<uid>.
// İzin listesi (PR 4.12c, context.noticeAllowlist): `premiere_started` yalnız listedekilere;
// diğerlerine bu bölüm için bildirim hiç yazılmaz (bekletilmez). `new_chapter` süzülmez.
import { allowedRecipient } from '../lib/noticeAllowlist.js';
import { readerNotice } from './readerNotices.js';

// features/notifications/utils/announcementRecipients.ts ile aynı.
export const MAX_READER_RECIPIENTS = 500;
export const MIN_READER_VIEWS = 2;

/** Önce takipçiler, sonra takipçi olmayan okurlar (en çok maxReaders). Tekrarsız, yazar hariç. */
export function announcementRecipients(authorId, followerIds, readerIds, maxReaders = MAX_READER_RECIPIENTS) {
  const recipients = new Set();
  followerIds.forEach(id => { if (id && id !== authorId) recipients.add(id); });
  let readers = 0;
  for (const id of readerIds) {
    if (readers >= maxReaders) break;
    if (!id || id === authorId || recipients.has(id)) continue;
    recipients.add(id);
    readers += 1;
  }
  return [...recipients];
}

async function ids(label, read) {
  try {
    return (await read()).docs.map(doc => doc.id);
  } catch (error) {
    // Biri okunamasa öteki ve takipçiler duyuruyu yine alır (istemciyle aynı).
    console.error(`[announce] ${label} okunamadı:`, error.message);
    return [];
  }
}

/** Önce "Haber ver" diyen aboneler (subscribers/{uid}), sonra en az MIN_READER_VIEWS kez açanlar. */
async function readerIds(firestore, storyId) {
  const story = firestore.collection('stories').doc(storyId);
  const [subscribers, viewers] = await Promise.all([
    ids('aboneler', () => story.collection('subscribers').limit(MAX_READER_RECIPIENTS).select().get()),
    ids('okurlar', () => story.collection('views')
      .where('count', '>=', MIN_READER_VIEWS).limit(MAX_READER_RECIPIENTS).select().get()),
  ]);
  return [...subscribers, ...viewers];
}

/** Duyurudan çıkacaklar: susturanlar ve yazarla iki yönlü engelliler. */
async function excluded(pool, storyId, authorId) {
  const { rows } = await pool.query(
    `SELECT user_id FROM story_mutes WHERE story_id = $1
     UNION SELECT blocked_id FROM blocks WHERE blocker_id = $2
     UNION SELECT blocker_id FROM blocks WHERE blocked_id = $2`, [storyId, authorId]);
  return rows.map(row => row.user_id);
}

/**
 * context: { pool, firestore, notifier, noticeAllowlist? }; chapter: { storyId, chapterId, authorId, storyTitle,
 * chapterNumber, exclude (Hatırlat diyenler), premiere }. Dönen: yazılmak istenen bildirim sayısı.
 */
export async function announceScheduledChapter({ pool, firestore, notifier, noticeAllowlist = null }, chapter) {
  const { storyId, chapterId, authorId, storyTitle, chapterNumber, exclude = [], premiere = false } = chapter;
  const [{ rows: followers }, readers, skip, { rows: [author] }] = await Promise.all([
    pool.query('SELECT follower_id FROM follows WHERE followee_id = $1', [authorId]),
    readerIds(firestore, storyId),
    excluded(pool, storyId, authorId),
    pool.query('SELECT display_name, username FROM users WHERE id = $1', [authorId]),
  ]);
  const drop = new Set([...exclude, ...skip]);
  const recipients = announcementRecipients(authorId, followers.map(row => row.follower_id), readers)
    .filter(id => !drop.has(id) && (!premiere || allowedRecipient(noticeAllowlist, id)));
  if (!recipients.length) return 0;
  const name = author?.display_name || author?.username || 'Takip ettiğin bir yazar';
  const notices = recipients.map(userId => readerNotice({
    userId, authorId, type: premiere ? 'premiere_started' : 'new_chapter', storyId, chapterId, story: storyTitle,
    chapter: chapterNumber, chapterNumber, author: name,
  }));
  await notifier.readerNotices(notices);
  console.log(`[announce] ${storyId}/${chapterId}: ${notices.length} alıcı`);
  return notices.length;
}
