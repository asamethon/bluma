import { logger } from '@/utils/logger';
import { doc, getDoc, getFirestore, updateDoc, type QuerySnapshot } from '@react-native-firebase/firestore';
import type { StudioChapter } from '../utils/chapterContent';
import { parseCommentStats } from '../utils/chapterExtras';
import { reanchor } from '../utils/paragraphAnchors';
import { buildReaderParagraphs } from '../utils/readerContent';

/** Yayındaki gövdesi değişen bölümler (yeni bölümün sayacı yoktur). */
export function changedChapters(chapters: StudioChapter[], existing: QuerySnapshot): StudioChapter[] {
  const published = new Map<string, unknown>();
  existing.docs.forEach(item => {
    const data = item.data();
    if (typeof data.sourceId === 'string') published.set(data.sourceId, data.content);
  });
  return chapters.filter(chapter => published.has(chapter.id) && published.get(chapter.id) !== chapter.content);
}

/**
 * Yayın yolunda yeniden çapalama (§4-4): düzenlenen bölümde yorumlu her
 * çapanın son bilinen anahtarı yeni metindeki satıra taşınır. Kural yazara
 * yalnız `paragraphAnchors`'ı açar. Yayını bekletmez ve bozmaz: hata loglanır,
 * eşik içi değişiklik okurken yine tanınır.
 */
export async function reanchorChapters(storyId: string, chapters: StudioChapter[]) {
  const db = getFirestore();
  await Promise.all(chapters.map(async chapter => {
    try {
      const ref = doc(db, 'stories', storyId, 'chapterStats', chapter.id);
      const snapshot = await getDoc(ref);
      if (!snapshot.exists()) return;
      const stats = parseCommentStats(snapshot.data());
      if (!Object.keys(stats.paragraphCounts).length) return;
      const paragraphs = buildReaderParagraphs(chapter.content, false).paragraphs;
      const next = reanchor(stats.paragraphCounts, stats.paragraphAnchors, paragraphs);
      if (next) await updateDoc(ref, { paragraphAnchors: next });
    } catch (error) {
      logger.warn('Paragraf çapaları taşınamadı:', error);
    }
  }));
}
