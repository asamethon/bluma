import { setLikeState } from '@/lib/likeToggle';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
} from '@react-native-firebase/firestore';
import { store } from '@/store';
import i18n from '@/i18n';
import { notificationActions } from '../../../store/notificationStore';
import { getStoryById } from './storyApi';
import { logger } from '@/utils/logger';
import { safeCount } from '@/utils/format';
import { parseCommentStats } from '../utils/chapterExtras';

/**
 * Bölüm beğenisinin sayacı. Kalıcı kimliği bilinen bölümde
 * `chapterStats/{chapterId}` (bölüm silinince kaymaz); bilinmiyorsa
 * (eski hikâye, eski sürümün bozduğu sıra) eski yol `chapters/{index}`.
 */
function counterRef(storyId: string, chapterIndex: number, chapterId: string | null) {
  return chapterId
    ? doc(getFirestore(), 'stories', storyId, 'chapterStats', chapterId)
    : doc(getFirestore(), 'stories', storyId, 'chapters', String(chapterIndex));
}

async function getChapterLike(storyId: string, chapterIndex: number, chapterId: string | null) {
  const { user } = store.getState().auth;
  const counter = counterRef(storyId, chapterIndex, chapterId);
  const [counterSnap, likeSnap] = await Promise.all([
    getDoc(counter),
    user?.id ? getDoc(doc(collection(counter, 'likes'), user.id)) : Promise.resolve(null),
  ]);
  const data = counterSnap.data();
  return {
    liked: !!likeSnap?.exists(),
    count: safeCount(data?.likesCount),
    // Aynı doküman paragraf ve bölüm yorum sayaçlarını da taşır: işaretler için ek okuma yok.
    stats: chapterId ? parseCommentStats(data) : null,
  };
}

/**
 * Bölüm beğenisi. Arayüz durumu okuyucu hook'unda tutulduğu için istenen
 * durum dışarıdan gelir; dokunuşlar bölüm başına birleşir ve kayıt ile sayaç
 * tek transaction'da yazılır.
 */
async function toggleChapterLike(storyId: string, chapterIndex: number, chapterId: string | null, wasLiked: boolean) {
  const { user } = store.getState().auth;
  if (!user?.id) return { success: false };
  const userId = user.id;

  try {
    const counter = counterRef(storyId, chapterIndex, chapterId);
    const outcome = await setLikeState({
      key: `chapter:${storyId}:${chapterId ?? chapterIndex}`,
      userId,
      desired: !wasLiked,
      previous: wasLiked,
      targets: {
        counter,
        like: doc(collection(counter, 'likes'), userId),
        counterMayBeMissing: !!chapterId,
      },
      onLiked: () => void notifyChapterAuthor(storyId, chapterIndex, chapterId),
    });
    return { success: outcome.ok };
  } catch (error) {
    logger.error('Toggle chapter like error:', error);
    return { success: false };
  }
}

async function notifyChapterAuthor(storyId: string, chapterIndex: number, chapterId: string | null) {
  const { user } = store.getState().auth;
  if (!user?.id) return;
  try {
    const story = await getStoryById(storyId);
    if (story && story.authorId !== user.id) {
      // Metin okuyanın dilinde üretilsin diye tarif dokümana yazılır.
      const params = {
        name: user.displayName || user.username || i18n.t('notifications.someone'),
        story: story.title,
        chapter: chapterIndex + 1,
      };
      notificationActions.createNotification({
        userId: story.authorId,
        senderId: user.id,
        type: 'like',
        title: i18n.t('notifications.chapterLikedTitle'),
        message: i18n.t('notifications.chapterLikedMessage', params),
        data: {
          storyId,
          chapterIndex: String(chapterIndex),
          ...(chapterId ? { chapterId } : {}),
          i18n: {
            titleKey: 'notifications.chapterLikedTitle',
            messageKey: 'notifications.chapterLikedMessage',
            params,
          },
        },
        isRead: false,
      }).catch(() => {});
    }
  } catch (error) {
    logger.error('Chapter like notification error:', error);
  }
}

export const chapterLikesActions = { getChapterLike, toggleChapterLike };
