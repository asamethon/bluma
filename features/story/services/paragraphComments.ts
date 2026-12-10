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
 * Bölüm yorum sayaçları ±1 (`chapterStats`): her bölüm yorumunda `commentsCount`
 * (bölüm sonundaki sayı), paragraf yorumunda ayrıca `paragraphCounts[çapa]`. Kural
 * bir yazımda tek paragraf anahtarına ve tek adıma izin verir; oynatılan anahtar
 * `lastParagraphKey` ile bildirilir. İkisi aynı yazımda gider (ilk yorum dokümanı kurar).
 *
 * Alan yoluyla `updateDoc`: `setDoc(merge)` ile `{ paragraphCounts: { [k]: increment } }`
 * yazmak haritayı boş harita olarak maskeye koyar ve öteki çapaları SİLER (kural da
 * bu yüzden reddeder). Doküman yoksa ilk yorumda sayılar doğrudan 1 yazılır.
 * Kural varlıktan önce değerlendirildiği için olmayan dokümanı güncellemek
 * `not-found` değil `permission-denied` döner (hiç beğeni almamış bölüm): bu
 * durumda yokluk tek okumayla doğrulanır, varsa sayıya dokunulmaz.
 * Düşüşte sayaçlardan biri 0'daysa (sayaçtan önce yazılmış yorum) kural eksiyi
 * reddeder: o zaman iki sayaç ayrı ayrı denenir, 0'daki olduğu yerde kalır.
 * Yazma arka planda: hata yorumun kendisini geri almaz (gece işi toparlar).
 */
export async function bumpChapterCounts(storyId: string, chapterId: string, delta: 1 | -1, key?: string) {
  const reference = doc(getFirestore(), 'stories', storyId, 'chapterStats', chapterId);
  const paragraph = key ? [new FieldPath('paragraphCounts', key), increment(delta), 'lastParagraphKey', key] : [];
  try {
    await updateDoc(reference, 'commentsCount', increment(delta), ...paragraph);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (delta < 0 && key && code === 'firestore/permission-denied') return void bumpEach(reference, key);
    const maybeMissing = code === 'firestore/not-found' || code === 'firestore/permission-denied';
    if (!maybeMissing || delta < 0 || (code !== 'firestore/not-found' && (await statsExist(reference)))) {
      logger.warn('Chapter counters skipped:', key ?? chapterId, error);
      return;
    }
    try {
      await setDoc(reference, {
        commentsCount: 1,
        ...(key ? { paragraphCounts: { [key]: 1 }, lastParagraphKey: key } : {}),
      }, { merge: true });
    } catch (retry) {
      logger.warn('Chapter counters skipped:', key ?? chapterId, retry);
    }
  }
}

/** Düşüşün yedeği: sayaçlar tek tek; 0'daki (kuralın reddettiği) atlanır. */
async function bumpEach(reference: ReturnType<typeof doc>, key: string) {
  await updateDoc(reference, 'commentsCount', increment(-1)).catch(() => {});
  await updateDoc(reference, new FieldPath('paragraphCounts', key), increment(-1), 'lastParagraphKey', key)
    .catch(error => logger.warn('Paragraph counter skipped:', key, error));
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
