import { assertEmailVerified } from '@/features/auth/services/emailVerification';
import i18n from '@/i18n';
import { store } from '@/store';
import { challengeActions } from '@/store/challengeStore';
import { logger } from '@/utils/logger';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';
import { toggleLikeState } from '@/lib/likeToggle';
import { notifyComment, notifyCommentLike, notifyMentions } from './commentNotifications';
import { bumpParagraphCount, type ParagraphFields } from './paragraphComments';
import { getStoryById } from './storyApi';

export async function addComment(
  storyId: string,
  content: string,
  parentId?: string,
  chapterIndex?: number,
  chapterId?: string,
  paragraph?: ParagraphFields,
) {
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
      // Paragraf yorumu yalnız kalıcı bölüm kimliğiyle (kural: paragraphKey → chapterId).
      ...(chapterId && paragraph ? paragraph : {}),
    });
    if (chapterId && paragraph) void bumpParagraphCount(storyId, chapterId, paragraph.paragraphKey, 1);
    // Paragraf yorumu hikâye sayacında ayrıca sayılır: genel listede görünen yorum
    // sayısı sayaçlardan türetilir (readerCommentCount), koleksiyon okunmaz.
    await updateDoc(doc(db, 'stories', storyId), {
      commentsCount: increment(1),
      ...(chapterId && paragraph ? { paragraphCommentsCount: increment(1) } : {}),
    });
    const link = chapterId && paragraph ? { chapterId, paragraphKey: paragraph.paragraphKey } : undefined;
    void notifyComment(storyId, reference.id, parentId, content, chapterIndex, link)
      .catch(error => logger.error('Comment notification error:', error));
    void notifyMentions(storyId, reference.id, content, chapterIndex, link)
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

type Snapshot = { ref: any; data: () => Record<string, unknown> | undefined };

/** Silinen paragraf yorumunun sayacı: kural tek adıma izin verdiği için yorum başına -1. */
const paragraphOf = (data: Record<string, unknown> | undefined) => (
  typeof data?.paragraphKey === 'string' && typeof data.chapterId === 'string'
    ? { chapterId: data.chapterId, key: data.paragraphKey }
    : null
);

async function deleteCommentDocument(storyId: string, snapshot: Snapshot) {
  try {
    const paragraph = paragraphOf(snapshot.data());
    const likes = await getDocs(collection(getFirestore(), 'stories', storyId, 'comments', snapshot.ref.id, 'likes'));
    await Promise.all(likes.docs.map(item => deleteDoc(item.ref)));
    await deleteDoc(snapshot.ref);
    return { count: 1, paragraph };
  } catch (error) {
    logger.warn('Comment cleanup skipped:', snapshot.ref.id, error);
    return { count: 0, paragraph: null };
  }
}

/**
 * Yorum silinince hikâye sayaçları -1. Paragraf yorumunda iki sayaç birlikte düşer;
 * paragraphCommentsCount sayaçtan önce yazılmış yorumda 0 (ya da yok) olabilir ve
 * kural 0'ın altını reddeder: o zaman yalnız commentsCount düşer, sayaç eksiye inmez.
 */
async function decrementStoryCounts(story: Snapshot['ref'], paragraph: boolean) {
  if (paragraph) {
    try {
      await updateDoc(story, { commentsCount: increment(-1), paragraphCommentsCount: increment(-1) });
      return;
    } catch (error) {
      if ((error as { code?: string })?.code !== 'firestore/permission-denied') throw error;
    }
  }
  await updateDoc(story, { commentsCount: increment(-1) });
}

/**
 * Yorum ve yanıtları. Yanıtlar (ve beğeni kayıtları) ÖNCE, ana yorum EN SON silinir: kural
 * yanıtı silme iznini ana yorumun sahibine bağlar (firestore.rules), ana yorum önce giderse
 * yanıt sahipsiz kalır. Bir yanıt silinemezse ana yoruma dokunulmaz ve hata döner (yutulmaz);
 * sayaçlar yalnız gerçekten silinen her belge için birer adım düşer.
 */
export async function deleteComment(storyId: string, commentId: string) {
  try {
    const db = getFirestore();
    const comments = collection(db, 'stories', storyId, 'comments');
    const reference = doc(comments, commentId);
    const [parent, replies] = await Promise.all([
      getDoc(reference),
      getDocs(query(comments, where('parentId', '==', commentId))),
    ]);
    const deleted = await Promise.all(replies.docs.map(reply => deleteCommentDocument(storyId, reply)));
    const repliesOk = deleted.every(item => item.count);
    if (repliesOk) deleted.push(await deleteCommentDocument(storyId, { ref: reference, data: () => parent.data() }));

    // Kural sayacı tek adım oynatır (`isCounterBump`); silinen her belge için ayrı -1.
    const story = doc(db, 'stories', storyId);
    for (const { count, paragraph } of deleted) {
      if (count) await decrementStoryCounts(story, Boolean(paragraph));
    }
    for (const { paragraph } of deleted) {
      if (paragraph) await bumpParagraphCount(storyId, paragraph.chapterId, paragraph.key, -1);
    }
    const ok = repliesOk && deleted[deleted.length - 1]?.count === 1;
    return ok ? { success: true } : { success: false, error: i18n.t('comments.deleteFailed') };
  } catch (error) {
    logger.error('Delete comment error:', error);
    return { success: false, error: i18n.t('comments.deleteFailed') };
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
    onLiked: () => {
      void notifyCommentLike(storyId, commentId).catch(error => logger.error('Comment like notification error:', error));
    },
  });
  return ok ? { success: true } : { success: false, error: i18n.t('comments.likeFailed') };
}


