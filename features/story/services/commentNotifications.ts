import i18n from '@/i18n';
import { store } from '@/store';
import { notificationActions } from '@/store/notificationStore';
import { createMentionNotification, type ParagraphLink } from '@/features/notifications/services/storyNotifications';
import { getUserByUsername } from '@/features/auth/services/userByUsername';
import { doc, getDoc, getFirestore } from '@react-native-firebase/firestore';
import { getCommentById } from './commentRecords';
import { getStoryForShelf } from './storyReads';
import { getStoryById } from './storyApi';

// Yorum bildirimleri (yanıt / yazar ve @etiket). Asla await edilmez: çağıran `void` ile ateşler.

export async function notifyComment(
  storyId: string, commentId: string, parentId: string | undefined, content: string, chapterIndex?: number, paragraph?: ParagraphLink,
) {
  const user = store.getState().auth.user;
  if (!user) return;
  const [story, parent] = await Promise.all([
    getStoryById(storyId),
    parentId ? getCommentById(storyId, parentId) : Promise.resolve(null),
  ]);
  const recipientId = parentId ? parent?.userId : story?.authorId;
  if (!recipientId || recipientId === user.id) return;
  void notificationActions.createCommentNotification(
    user.id,
    recipientId,
    user.displayName || user.username || i18n.t('notifications.someone'),
    story?.title || i18n.t('common.story'),
    storyId,
    content,
    commentId,
    parentId,
    chapterIndex,
    paragraph,
  );
}

export async function notifyMentions(storyId: string, commentId: string, content: string, chapterIndex?: number, paragraph?: ParagraphLink) {
  try {
    const user = store.getState().auth.user;
    if (!user?.id) return;
    const matches = content.match(/@([a-zA-Z0-9_]+)/g);
    if (!matches) return;
    const usernames = Array.from(new Set(matches.map(m => m.slice(1).toLowerCase()))).slice(0, 10);
    if (usernames.length === 0) return;
    const story = await getStoryById(storyId);
    const storyTitle = story?.title || i18n.t('common.story');
    await Promise.all(
      usernames.map(async (username) => {
        try {
          // Tek arama noktası: eski adlara düşme mantığı da buradan gelsin,
          // yoksa ad değiştiren birine atılan etiket bildirim üretmez.
          const mentioned = await getUserByUsername(username);
          const mentionedId = mentioned?.id;
          if (!mentionedId || mentionedId === user.id) return;
          await createMentionNotification(
            user.id,
            mentionedId,
            user.displayName || user.username || '',
            storyTitle,
            storyId,
            content,
            commentId,
            chapterIndex,
            paragraph,
          );
        } catch {
          // ignore
        }
      }),
    );
  } catch {
    // ignore
  }
}

/**
 * Yorum beğenisi bildirimi: yalnız gerçek false→true geçişinde (toggleLikeState
 * `onLiked`), kendi yorumuna değil. Kimlik `commentLike_<yorum>_<beğenen>`: geri alıp
 * tekrar beğenmek ikinci bildirim üretmez. Paragraf yorumuysa bildirim satırı taşır
 * (notificationTarget okuyucuda o satırın sayfasını açar). Asla await edilmez.
 */
export async function notifyCommentLike(storyId: string, commentId: string) {
  const user = store.getState().auth.user;
  if (!user?.id) return;
  const [snapshot, story] = await Promise.all([
    getDoc(doc(getFirestore(), 'stories', storyId, 'comments', commentId)),
    getStoryForShelf(storyId),
  ]);
  const comment = snapshot.data();
  if (!comment?.userId || comment.userId === user.id) return;
  const params = {
    name: user.displayName || user.username || i18n.t('notifications.someone'),
    story: story?.title || i18n.t('common.story'),
  };
  const paragraph = typeof comment.paragraphKey === 'string' && typeof comment.chapterId === 'string'
    ? { chapterId: comment.chapterId, paragraphKey: comment.paragraphKey } : {};
  void notificationActions.createNotification({
    userId: comment.userId,
    senderId: user.id,
    type: 'like',
    title: i18n.t('notifications.commentLikedTitle'),
    message: i18n.t('notifications.commentLikedMessage', params),
    data: {
      storyId,
      storyTitle: params.story,
      commentId,
      ...(typeof comment.chapterIndex === 'number' ? { chapterIndex: String(comment.chapterIndex) } : {}),
      ...paragraph,
      i18n: { titleKey: 'notifications.commentLikedTitle', messageKey: 'notifications.commentLikedMessage', params },
    },
    isRead: false,
  }, `commentLike_${commentId}_${user.id}`);
}
