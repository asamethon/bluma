import type { ChapterCommentStats, Comment } from '@/types';
import { logger } from '@/utils/logger';
import {
  FieldPath,
  collection,
  doc,
  getDoc,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';
import { parseCommentStats } from '../utils/chapterExtras';
import { type ParagraphSort } from '../utils/paragraphComments';

/** Paragraf yorumunun dokümana eklenen alanları (docs/V4-FAZ3-PLANI.md §2). */
export type ParagraphFields = { paragraphKey: string; paragraphOrder: number; paragraphExcerpt: string };

/** Sayfada en çok bu kadar yorum (yanıtlar dahil) dinlenir. */
const PAGE = 100;

/**
 * `chapterStats.paragraphCounts[çapa]` ±1. Kural bir yazımda tek anahtara ve
 * tek adıma izin verir; oynatılan anahtar `lastParagraphKey` ile bildirilir.
 *
 * Alan yoluyla `updateDoc`: `setDoc(merge)` ile `{ paragraphCounts: { [k]: increment } }`
 * yazmak haritayı boş harita olarak maskeye koyar ve öteki çapaları SİLER (kural da
 * bu yüzden reddeder). Doküman yoksa ilk yorumda sayı doğrudan 1 yazılır.
 * Kural varlıktan önce değerlendirildiği için olmayan dokümanı güncellemek
 * `not-found` değil `permission-denied` döner (hiç beğeni almamış bölüm): bu
 * durumda yokluk tek okumayla doğrulanır, varsa sayıya dokunulmaz.
 * Yazma arka planda: hata yorumun kendisini geri almaz (gece işi toparlar).
 */
export async function bumpParagraphCount(storyId: string, chapterId: string, key: string, delta: 1 | -1) {
  const reference = doc(getFirestore(), 'stories', storyId, 'chapterStats', chapterId);
  try {
    await updateDoc(reference, new FieldPath('paragraphCounts', key), increment(delta), 'lastParagraphKey', key);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const maybeMissing = code === 'firestore/not-found' || code === 'firestore/permission-denied';
    if (!maybeMissing || delta < 0 || (code !== 'firestore/not-found' && (await statsExist(reference)))) {
      logger.warn('Paragraph counter skipped:', key, error);
      return;
    }
    try {
      await setDoc(reference, { paragraphCounts: { [key]: 1 }, lastParagraphKey: key }, { merge: true });
    } catch (retry) {
      logger.warn('Paragraph counter skipped:', key, retry);
    }
  }
}

/** Okunamazsa "var" sayılır: yanlışlıkla üzerine yazmaktansa sayaç atlanır. */
async function statsExist(reference: ReturnType<typeof doc>): Promise<boolean> {
  try {
    return (await getDoc(reference)).exists();
  } catch {
    return true;
  }
}

/**
 * Bir satırın yorumlarını (yanıtlar dahil) dinler; Popüler beğeniye, Yeni
 * tarihe göre sunucuda sıralanır. Yerel yazımlar (yeni yorum) gecikmesiz düşer.
 * Dönen fonksiyon dinleyiciyi kapatır.
 */
export function listenParagraphComments(
  storyId: string,
  chapterId: string,
  anchor: string,
  sort: ParagraphSort,
  onChange: (comments: Comment[]) => void,
  onError: () => void,
) {
  const source = query(
    collection(getFirestore(), 'stories', storyId, 'comments'),
    where('chapterId', '==', chapterId),
    where('paragraphKey', '==', anchor),
    orderBy(sort === 'popular' ? 'likesCount' : 'createdAt', 'desc'),
    limit(PAGE),
  );
  return onSnapshot(
    source,
    snapshot => onChange(snapshot.docs.map(item => {
      const data = item.data() as Omit<Comment, 'id' | 'user'>;
      return { ...data, id: item.id, user: { id: data.userId, email: '', displayName: '', authProvider: 'email' } } as Comment;
    })),
    error => {
      logger.warn('Paragraph comments listener error:', error);
      onError();
    },
  );
}

/** Okurun beğendiği yorumlar (kalp dolu görünsün). Tek tek okunur; sayfa başına en çok 100. */
export async function loadLikedComments(storyId: string, commentIds: readonly string[], userId: string) {
  const db = getFirestore();
  const results = await Promise.all(commentIds.map(async id => {
    try {
      const like = await getDoc(doc(db, 'stories', storyId, 'comments', id, 'likes', userId));
      return like.exists() ? id : null;
    } catch {
      return null;
    }
  }));
  return results.filter((id): id is string => !!id);
}

/**
 * Bölümün yorum sayaçları (`chapterStats`): okuyucudaki paragraf işaretleri.
 * Dinleyici: okurun kendi yorumu (yerel yazım) ve başkalarınınki işarete anında düşer.
 */
export function listenChapterStats(storyId: string, chapterId: string, onChange: (stats: ChapterCommentStats) => void) {
  return onSnapshot(
    doc(getFirestore(), 'stories', storyId, 'chapterStats', chapterId),
    snapshot => onChange(parseCommentStats(snapshot.data())),
    error => logger.warn('Chapter stats listener error:', error),
  );
}
