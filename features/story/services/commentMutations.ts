import { assertEmailVerified } from '@/features/auth/services/emailVerification';
import i18n from '@/i18n';
import { store } from '@/store';
import { challengeActions } from '@/store/challengeStore';
import { notificationActions } from '@/store/notificationStore';
import { logger } from '@/utils/logger';
import { createMentionNotification } from '@/features/notifications/services/storyNotifications';
import { getUserByUsername } from '@/features/auth/services/userByUsername';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  increment,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';
import { toggleLikeState } from '@/lib/likeToggle';
import { getCommentById } from './commentRecords';
import { getStoryById } from './storyApi';

async function notifyComment(storyId: string, commentId: string, parentId: string | undefined, content: string, chapterIndex?: number) {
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
  );
}

async function notifyMentions(storyId: string, commentId: string, content: string, chapterIndex?: number) {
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

export async function addComment(storyId: string, content: string, parentId?: string, chapterIndex?: number, chapterId?: string) {
  try {
    const user = store.getState().auth.user;
    if (!user?.id) throw new Error(i18n.t('errors.loginRequired'));
    const verified = await assertEmailVerified();
    if (!verified.ok) return { success: false, error: verified.error };
    const db = getFirestore();
    const reference = await addDoc(collection(db, 'stories', storyId, 'comments'), {
      storyId,
      userId: user.id,
      content,
      likesCount: 0,
      isEdited: false,
      parentId: parentId || null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...(typeof chapterIndex === 'number' ? { chapterIndex } : {}),
      ...(chapterId ? { chapterId } : {}),
    });
    await updateDoc(doc(db, 'stories', storyId), { commentsCount: increment(1) });
    void notifyComment(storyId, reference.id, parentId, content, chapterIndex)
      .catch(error => logger.error('Comment notification error:', error));
    void notifyMentions(storyId, reference.id, content, chapterIndex)
      .catch(error => logger.error('Mention notification error:', error));
    if (!parentId) {
      try {
        const userComments = await getDocs(
          query(
            collection(getFirestore(), 'stories', storyId, 'comments'),
            where('userId', '==', user.id),
          ),
        );
        const hasOtherComment = userComments.docs.some((docSnap) => {
          const data = docSnap.data() as { parentId?: string };
          return docSnap.id !== reference.id && !data.parentId;
        });
        if (!hasOtherComment) {
          const story = await getStoryById(storyId);
          if (story?.authorId && story.authorId !== user.id) {
            void challengeActions.trackAction(user.id, 'commentsPosted');
          } else if (!story?.authorId) {
            void challengeActions.trackAction(user.id, 'commentsPosted');
          }
        }
      } catch {
        const story = await getStoryById(storyId);
        if (story?.authorId && story.authorId !== user.id) {
          void challengeActions.trackAction(user.id, 'commentsPosted');
        } else {
          void challengeActions.trackAction(user.id, 'commentsPosted');
        }
      }
    }
    return { success: true, commentId: reference.id };
  } catch (error) {
    logger.error('Add comment error:', error);
    return { success: false, error: error instanceof Error ? error.message : i18n.t('comments.createFailed') };
  }
}

async function deleteCommentDocument(storyId: string, reference: any) {
  try {
    const likes = await getDocs(collection(getFirestore(), 'stories', storyId, 'comments', reference.id, 'likes'));
    await Promise.all(likes.docs.map(item => deleteDoc(item.ref)));
    await deleteDoc(reference);
    return 1;
  } catch (error) {
    logger.warn('Comment cleanup skipped:', reference.id, error);
    return 0;
  }
}

export async function deleteComment(storyId: string, commentId: string) {
  try {
    const db = getFirestore();
    const comments = collection(db, 'stories', storyId, 'comments');
    const reference = doc(comments, commentId);
    const replies = await getDocs(query(comments, where('parentId', '==', commentId)));
    const deleted = await Promise.all([
      ...replies.docs.map(reply => deleteCommentDocument(storyId, reply.ref)),
      deleteCommentDocument(storyId, reference),
    ]);
    const count = deleted.reduce<number>((total, value) => total + value, 0);
    // Kural sayacı tek adım oynatmaya izin veriyor (firestore.rules
    // `isCounterBump`); toplu azaltma herkesin sayacı sıfırlamasına açıktı.
    // Silinen her belge için ayrı bir -1 yazılır; yarıda kalırsa push-worker
    // içindeki reconcile-counters işi farkı toparlar.
    const story = doc(db, 'stories', storyId);
    for (let index = 0; index < count; index += 1) {
      await updateDoc(story, { commentsCount: increment(-1) });
    }
    return { success: true };
  } catch (error) {
    logger.error('Delete comment error:', error);
    return { success: false, error: error instanceof Error ? error.message : i18n.t('comments.deleteFailed') };
  }
}

/**
 * Yorum beğenisi. Satırda beğeni DURUMU gösterilmediği için istenen durum
 * sunucudan okunur ve aynı transaction içinde çevrilir; dokunuşlar yorum
 * başına sıraya dizilir, iç içe geçmez.
 */
export async function likeComment(storyId: string, commentId: string) {
  const userId = store.getState().auth.user?.id;
  if (!userId) return { success: false, error: i18n.t('errors.loginRequired') };
  const db = getFirestore();
  const ok = await toggleLikeState({
    key: `storyComment:${storyId}:${commentId}`,
    userId,
    targets: {
      counter: doc(db, 'stories', storyId, 'comments', commentId),
      like: doc(db, 'stories', storyId, 'comments', commentId, 'likes', userId),
    },
  });
  return ok ? { success: true } : { success: false, error: i18n.t('comments.likeFailed') };
}


