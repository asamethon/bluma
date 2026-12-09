import { logger } from '@/utils/logger';
import { doc, getDoc, getFirestore } from '@react-native-firebase/firestore';
import { parseCommentStats } from '../utils/chapterExtras';
import { chapterLines } from '../utils/paragraphAnchors';
import type { ChapterText } from '../utils/paragraphComments';
import { buildReaderParagraphs } from '../utils/readerContent';
import { getStoryById } from './storyReads';

/**
 * Genel yorum listesinin "satır yerinde mi" kararı için bölüm satırları. Bölüm başına
 * 2 okuma (metin + `chapterStats`'taki yeniden çapalama haritası), sonuç 10 dk bellekte:
 * liste yeniden açılınca, sayfa yüklenince ya da yeni yorum gelince yeniden okunmaz.
 * Sayaçlar önbelleğe alınmaz; çapalar listedeki yorumlardan sayılır (bkz. livenessFrom).
 */
const TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; value: Promise<ChapterText> }>();

async function readChapter(storyId: string, index: number, chapterId: string): Promise<ChapterText> {
  try {
    const db = getFirestore();
    const [chapter, stats] = await Promise.all([
      getDoc(doc(db, 'stories', storyId, 'chapters', String(index))),
      getDoc(doc(db, 'stories', storyId, 'chapterStats', chapterId)),
    ]);
    const content = chapter.data()?.content;
    if (typeof content !== 'string') return 'unknown';
    const parsed = parseCommentStats(stats.data());
    return {
      index,
      lines: chapterLines(buildReaderParagraphs(content, false).paragraphs).flat(),
      anchors: parsed.paragraphAnchors,
      counts: parsed.paragraphCounts,
    };
  } catch (error) {
    logger.warn('Chapter lines skipped:', error);
    return 'unknown';
  }
}

/** Yalnız önbellekte olmayan bölümler okunur; hikâye dokümanı da yalnız o zaman. */
export async function loadChapterTexts(storyId: string, chapterIds: readonly string[]) {
  const now = Date.now();
  const fresh = (id: string) => {
    const entry = cache.get(`${storyId}:${id}`);
    return entry && now - entry.at < TTL_MS ? entry : null;
  };
  const missing = chapterIds.filter(id => !fresh(id));
  if (missing.length) {
    const story = getStoryById(storyId);
    for (const id of missing) {
      const value = story.then(found => {
        if (!found) return 'unknown' as const;
        const index = found.chapterIds?.indexOf(id) ?? -1;
        return index < 0 ? ('lost' as const) : readChapter(storyId, index, id);
      });
      cache.set(`${storyId}:${id}`, { at: now, value });
      // Okunamayan bölüm önbellekte kalmasın: bir sonraki açılış yeniden dener.
      void value.then(result => { if (result === 'unknown') cache.delete(`${storyId}:${id}`); });
    }
  }
  const entries = await Promise.all(chapterIds.map(async id => [id, await cache.get(`${storyId}:${id}`)!.value] as const));
  return new Map<string, ChapterText>(entries);
}
