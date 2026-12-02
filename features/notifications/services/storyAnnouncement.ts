import i18n from '@/i18n';
import { logger } from '@/utils/logger';
import { collection, getDocs, getFirestore, limit, query, where } from '@react-native-firebase/firestore';
import { announcementRecipients, MAX_READER_RECIPIENTS, MIN_READER_VIEWS } from '../utils/announcementRecipients';
import { createNotification } from './notificationRepository';

/** Aynı anda en fazla bu kadar bildirim yazılır; 500+ alıcıda istemciyi boğmamak için. */
const WRITE_CONCURRENCY = 20;

type Kind = 'new_story' | 'new_chapter';

async function followerIds(authorId: string) {
  const snapshot = await getDocs(collection(getFirestore(), 'users', authorId, 'followers'));
  return snapshot.docs.map(item => item.id);
}

/** Hikâyeyi en az MIN_READER_VIEWS kez açan okurlar (views/{uid}.count). */
async function readerIds(storyId: string) {
  try {
    const views = collection(getFirestore(), 'stories', storyId, 'views');
    const snapshot = await getDocs(query(views, where('count', '>=', MIN_READER_VIEWS), limit(MAX_READER_RECIPIENTS)));
    return snapshot.docs.map(item => item.id);
  } catch (error) {
    // Okur listesi alınamasa da takipçiler duyuruyu alır.
    logger.error('Announcement readers error:', error);
    return [];
  }
}

/**
 * Yeni hikâye takipçilere, yeni bölüm takipçilere ve hikâyeyi düzenli açan
 * okurlara duyurulur. Çağıran `await` etmez (bildirim gönderimi beklenmez).
 */
export async function announceStory(
  authorId: string,
  authorName: string,
  storyId: string,
  storyTitle: string,
  kind: Kind,
  chapterNumber?: number,
) {
  try {
    const [followers, readers] = await Promise.all([
      followerIds(authorId),
      kind === 'new_chapter' ? readerIds(storyId) : Promise.resolve([]),
    ]);
    const titleKey = kind === 'new_story' ? 'notifications.newStoryTitle' : 'notifications.newChapterTitle';
    const messageKey = kind === 'new_story'
      ? 'notifications.newStoryMessage'
      : chapterNumber ? 'notifications.newChapterMessageNumbered' : 'notifications.newChapterMessage';
    const params = { author: authorName, story: storyTitle, ...(chapterNumber ? { chapter: chapterNumber } : {}) };
    const notification = {
      senderId: authorId,
      type: kind === 'new_story' ? 'story_published' as const : 'new_chapter' as const,
      title: i18n.t(titleKey),
      message: i18n.t(messageKey, params),
      data: {
        storyId,
        storyTitle,
        ...(chapterNumber ? { chapterNumber: String(chapterNumber) } : {}),
        i18n: { titleKey, messageKey, params },
      },
      isRead: false,
    };
    // Tek tek yazılır: alıcılardan biri yazarı engellediyse kural yalnızca
    // o yazımı reddeder; toplu yazım (batch) hepsini düşürürdü.
    const recipients = announcementRecipients(authorId, followers, readers);
    for (let start = 0; start < recipients.length; start += WRITE_CONCURRENCY) {
      await Promise.all(recipients.slice(start, start + WRITE_CONCURRENCY)
        .map(userId => createNotification({ ...notification, userId })));
    }
  } catch (error) {
    logger.error('Announce story error:', error);
  }
}
