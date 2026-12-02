import { storyActions } from '@/store/storyStore';
import { useCallback, useEffect, useRef, useState } from 'react';

type Chapter = Awaited<ReturnType<typeof storyActions.getChapterWithOfflineFallback>>;

type Params = {
  storyId: string;
  chapterIndex: number;
  /** Bölümler alt koleksiyonda değilse içerik hikâye dokümanından gelir. */
  enabled: boolean;
};

/** Bölüm metnini getirir ve komşu bölümleri ön belleğe alır. */
export function useChapterContent({ storyId, chapterIndex, enabled }: Params) {
  // Metin hangi bölüme ait olduğuyla tutulur: bölüm değişirken eski metin
  // yeni sıra numarasıyla eşleşip yanlış kimlik üretmesin.
  const [loaded, setLoaded] = useState<{ index: number; text: string } | null>(null);
  const cache = useRef(new Map<number, Promise<Chapter>>());

  const fetchChapter = useCallback((index: number) => {
    const cached = cache.current.get(index);
    if (cached) return cached;
    const request = storyActions.getChapterWithOfflineFallback(storyId, index).catch(() => null);
    cache.current.set(index, request);
    return request;
  }, [storyId]);

  const resetCache = useCallback(() => cache.current.clear(), []);

  useEffect(() => {
    if (!enabled) return;
    const lifecycle = { active: true };
    if (!cache.current.has(chapterIndex)) setLoaded(null);
    void fetchChapter(chapterIndex).then(chapter => {
      if (lifecycle.active) setLoaded({ index: chapterIndex, text: chapter?.content || '' });
    });
    // Komşu bölümler önden çekilir ki ileri/geri geçiş anlık olsun.
    [chapterIndex - 1, chapterIndex + 1]
      .filter(index => index >= 0)
      .forEach(index => { void fetchChapter(index); });
    return () => { lifecycle.active = false; };
  }, [chapterIndex, enabled, fetchChapter]);

  // Önbellekteki bölüme geçerken önceki metin bir an görünür (titreme olmasın);
  // kimlik yalnızca `bodyIndex` güncel bölümse çözülür.
  return { body: loaded?.text ?? null, bodyIndex: loaded?.index ?? null, resetCache };
}
