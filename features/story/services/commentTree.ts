import { logger } from '@/utils/logger';
import { collection, deleteDoc, getDocs, getFirestore, query, where } from '@react-native-firebase/firestore';

export type CommentSnapshot = { ref: any; data: () => Record<string, unknown> | undefined };

/** Eski derin zincirde yürünecek en çok seviye (bozuk veride döngüye karşı). */
const MAX_LEVELS = 12;
/** Firestore `in` sorgusunun sınırı. */
const IN_LIMIT = 30;

/**
 * Yorumun soyu seviye seviye: [doğrudan yanıtlar, onların yanıtları, ...]. Yeni yanıtlar
 * hep köke yazıldığı için çoğu zaman tek seviye; eski zincirler `parentId in [...]` ile yürünür.
 */
export async function collectDescendants(storyId: string, commentId: string): Promise<CommentSnapshot[][]> {
  const comments = collection(getFirestore(), 'stories', storyId, 'comments');
  const levels: CommentSnapshot[][] = [];
  const seen = new Set([commentId]);
  let parents = [commentId];
  while (parents.length && levels.length < MAX_LEVELS) {
    const chunks = Array.from({ length: Math.ceil(parents.length / IN_LIMIT) }, (_, index) => parents.slice(index * IN_LIMIT, (index + 1) * IN_LIMIT));
    const snapshots = await Promise.all(chunks.map(ids => getDocs(query(comments, where('parentId', 'in', ids)))));
    const level = snapshots.flatMap(snapshot => snapshot.docs).filter(item => !seen.has(item.id));
    level.forEach(item => seen.add(item.id));
    if (!level.length) break;
    levels.push(level);
    parents = level.map(item => item.id);
  }
  return levels;
}

/**
 * Silinen yorumun bölüm sayaçları (`chapterStats`): kural tek adıma izin verdiği için
 * yorum başına -1. Kalıcı bölüm kimliği yoksa (eski yorum) bölüm sayacı yok.
 */
const chapterOf = (data: Record<string, unknown> | undefined) => (
  typeof data?.chapterId === 'string' && data.chapterId
    ? { chapterId: data.chapterId, key: typeof data.paragraphKey === 'string' && data.paragraphKey ? data.paragraphKey : null }
    : null
);

/** Yorumun beğeni kayıtları, sonra kendisi. Silinemezse sayılmaz (`count: 0`). */
export async function deleteCommentDocument(storyId: string, snapshot: CommentSnapshot) {
  try {
    const chapter = chapterOf(snapshot.data());
    const likes = await getDocs(collection(getFirestore(), 'stories', storyId, 'comments', snapshot.ref.id, 'likes'));
    await Promise.all(likes.docs.map(item => deleteDoc(item.ref)));
    await deleteDoc(snapshot.ref);
    return { count: 1, chapter };
  } catch (error) {
    logger.warn('Comment cleanup skipped:', snapshot.ref.id, error);
    return { count: 0, chapter: null };
  }
}
