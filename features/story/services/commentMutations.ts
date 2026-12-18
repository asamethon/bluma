import { assertEmailVerified } from '@/features/auth/services/emailVerification';
import i18n from '@/i18n';
import { store } from '@/store';
import { challengeActions } from '@/store/challengeStore';
import { logger } from '@/utils/logger';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';
import { setLikeState, toggleLikeState } from '@/lib/likeToggle';
import { notifyComment, notifyCommentLike, notifyMentions } from './commentNotifications';
import { bumpChapterCounts, type ParagraphFields } from './paragraphComments';
import { getStoryById } from './storyApi';
import { collectDescendants, deleteCommentDocument, type CommentSnapshot } from './commentTree';

/** İyimser gönderim için yorumun kimliği önceden alınır: listede bekleyen satır aynı kimlikle durur. */
export const newCommentId = (storyId: string) => doc(collection(getFirestore(), 'stories', storyId, 'comments')).id;

/**
 * Yorum ya da yanıt. Yanıtın `parentId`'si her zaman thread KÖKÜDÜR (çağıran çözer):
 * ekranda en çok iki seviye var. `commentId` verilirse o kimlikle yazılır.
 */
export async function addComment(
  storyId: string,
  content: string,
  parentId?: string,
  chapterIndex?: number,
  chapterId?: string,
  paragraph?: ParagraphFields,
  commentId?: string,
) {
  try {
    const user = store.getState().auth.user;
    if (!user?.id) throw new Error(i18n.t('errors.loginRequired'));
    const verified = await assertEmailVerified();
    if (!verified.ok) return { success: false, error: verified.error };
    const db = getFirestore();
    const comments = collection(db, 'stories', storyId, 'comments');
    const reference = commentId ? doc(comments, commentId) : doc(comments);
    await setDoc(reference, {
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
    // Bölüm sayaçları (bölüm sonu yorum sayısı, paragraf işareti) arka planda.
    if (chapterId) void bumpChapterCounts(storyId, chapterId, 1, paragraph?.paragraphKey);
    // Paragraf yorumu hikâye sayacında ayrıca sayılır: genel listede görünen yorum
    // sayısı sayaçlardan türetilir (readerCommentCount), koleksiyon okunmaz. Yorum yazıldı:
    // sayaç hatası gönderimi geri almaz (gece işi toparlar), yalnız kaydedilir.
    await updateDoc(doc(db, 'stories', storyId), {
      commentsCount: increment(1),
      ...(chapterId && paragraph ? { paragraphCommentsCount: increment(1) } : {}),
    }).catch(error => logger.warn('Comment counter skipped:', error));
    const link = chapterId && paragraph ? { chapterId, paragraphKey: paragraph.paragraphKey } : undefined;
    void notifyComment(storyId, reference.id, parentId, content, chapterIndex, link)
      .catch(error => logger.error('Comment notification error:', error));
    void notifyMentions(storyId, reference.id, content, chapterIndex, link)
      .catch(error => logger.error('Mention notification error:', error));
    if (!parentId) void trackFirstComment(storyId, user.id, reference.id);
    return { success: true, commentId: reference.id };
  } catch (error) {
    logger.error('Add comment error:', error);
    return { success: false, error: error instanceof Error ? error.message : i18n.t('comments.createFailed') };
  }
}

/**
 * Görev ilerlemesi: okurun bu hikâyedeki ilk ana yorumu sayılır (kendi hikâyesi
 * hariç). Yorumlar okunamazsa yine sayılır (eski davranış).
 */
async function trackFirstComment(storyId: string, userId: string, commentId: string) {
  try {
    const mine = await getDocs(query(collection(getFirestore(), 'stories', storyId, 'comments'), where('userId', '==', userId)));
    const hasOther = mine.docs.some(item => item.id !== commentId && !(item.data() as { parentId?: string }).parentId);
    if (hasOther) return;
    const story = await getStoryById(storyId);
    if (story?.authorId === userId) return;
  } catch {
    // okunamadı: sayılır
  }
  void challengeActions.trackAction(userId, 'commentsPosted');
}

/**
 * Yorum silinince hikâye sayaçları -1. Paragraf yorumunda iki sayaç birlikte düşer;
 * paragraphCommentsCount sayaçtan önce yazılmış yorumda 0 (ya da yok) olabilir ve
 * kural 0'ın altını reddeder: o zaman yalnız commentsCount düşer, sayaç eksiye inmez.
 */
async function decrementStoryCounts(story: CommentSnapshot['ref'], paragraph: boolean) {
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
 * Yorum ve bütün soyu (eski derin zincirlerde dolaylı yanıtlar dahil). Soy EN DERİNDEN
 * başlayarak, yorumun kendisi EN SON silinir: kural yanıtı silme iznini atasının sahibine
 * bağlar (firestore.rules), ata önce giderse alttaki sahipsiz kalır. Doğrudan bir yanıt
 * silinemezse yoruma dokunulmaz ve hata döner (yutulmaz); daha derindeki silinemeyen
 * yanıt yetim kalır (listede gizli, gece işi toplar). Sayaçlar yalnız gerçekten silinen
 * her belge için birer adım düşer.
 */
export async function deleteComment(storyId: string, commentId: string) {
  try {
    const db = getFirestore();
    const reference = doc(collection(db, 'stories', storyId, 'comments'), commentId);
    const [parent, levels] = await Promise.all([getDoc(reference), collectDescendants(storyId, commentId)]);
    const deleted: Awaited<ReturnType<typeof deleteCommentDocument>>[] = [];
    let childrenOk = true;
    for (const [depth, level] of [...levels.entries()].reverse()) {
      const results = await Promise.all(level.map(item => deleteCommentDocument(storyId, item)));
      deleted.push(...results);
      if (depth === 0) childrenOk = results.every(item => item.count);
    }
    if (childrenOk) deleted.push(await deleteCommentDocument(storyId, { ref: reference, data: () => parent.data() }));

    // Kural sayacı tek adım oynatır (`isCounterBump`); silinen her belge için ayrı -1.
    const story = doc(db, 'stories', storyId);
    for (const { count, chapter } of deleted) {
      if (count) await decrementStoryCounts(story, Boolean(chapter?.key));
    }
    for (const { chapter } of deleted) {
      if (chapter) await bumpChapterCounts(storyId, chapter.chapterId, -1, chapter.key ?? undefined);
    }
    const ok = childrenOk && deleted[deleted.length - 1]?.count === 1;
    return ok ? { success: true } : { success: false, error: i18n.t('comments.deleteFailed') };
  } catch (error) {
    logger.error('Delete comment error:', error);
    return { success: false, error: i18n.t('comments.deleteFailed') };
  }
}

/**
 * Yorum beğenisi. Arayüz durumu biliyorsa (`desired`) istenen durum yazılır, dokunuşlar
 * birleştirilir; bilmiyorsa sunucudaki durum çevrilir (sıraya dizilerek).
 */
export async function likeComment(storyId: string, commentId: string, desired?: boolean) {
  const userId = store.getState().auth.user?.id;
  if (!userId) return { success: false, error: i18n.t('errors.loginRequired') };
  const db = getFirestore();
  const options = {
    key: `storyComment:${storyId}:${commentId}`,
    userId,
    targets: {
      counter: doc(db, 'stories', storyId, 'comments', commentId),
      like: doc(db, 'stories', storyId, 'comments', commentId, 'likes', userId),
    },
    onLiked: () => {
      void notifyCommentLike(storyId, commentId).catch(error => logger.error('Comment like notification error:', error));
    },
  };
  const ok = desired === undefined
    ? await toggleLikeState(options)
    : (await setLikeState({ ...options, desired, previous: !desired })).ok;
  return ok ? { success: true } : { success: false, error: i18n.t('comments.likeFailed') };
}
