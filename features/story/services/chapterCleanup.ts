import { logger } from '@/utils/logger';
import { collection, deleteDoc, doc, getDocs, getFirestore, query, where } from '@react-native-firebase/firestore';
import { deleteComment } from './commentMutations';

/**
 * Yayından kaldırılan bölümün yorumları: kalıcı kimliğiyle (`chapterId`) bağlı
 * yorumlar ve kimliği olmayan eski yorumlardan o sıradakiler. Her ana yorum
 * `deleteComment` ile (yanıtları, beğenileri, hikâye ve bölüm sayaçlarıyla
 * birlikte) silinir: sayaçlar yorum yorum düşer, tutarlı kalır.
 */
export async function deleteChapterComments(storyId: string, chapterId: string, index: number) {
  try {
    const comments = collection(getFirestore(), 'stories', storyId, 'comments');
    const [byId, byIndex] = await Promise.all([
      getDocs(query(comments, where('chapterId', '==', chapterId))),
      getDocs(query(comments, where('chapterIndex', '==', index))),
    ]);
    const roots = [
      ...byId.docs,
      ...byIndex.docs.filter(item => !item.data().chapterId),
    ].filter(item => !item.data().parentId).map(item => item.id);
    for (const id of new Set(roots)) await deleteComment(storyId, id);
  } catch (error) {
    logger.warn('Bölüm yorumları silinemedi:', error);
  }
}

/** Bölümün beğeni kayıtları ve sayaç dokümanı (`chapterStats/{chapterId}`). */
export async function deleteChapterStats(storyId: string, chapterId: string) {
  try {
    const stats = doc(getFirestore(), 'stories', storyId, 'chapterStats', chapterId);
    const likes = await getDocs(collection(stats, 'likes'));
    await Promise.all(likes.docs.map(item => deleteDoc(item.ref)));
    await deleteDoc(stats);
  } catch (error) {
    logger.warn('Bölüm sayaçları silinemedi:', error);
  }
}
