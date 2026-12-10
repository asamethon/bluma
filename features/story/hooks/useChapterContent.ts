import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { storyActions } from '@/store/storyStore';
import type { ChapterLoad } from '../services/offline/fallback';
import { useCallback, useEffect, useRef, useState } from 'react';

type Params = {
  storyId: string;
  chapterIndex: number;
  /** Bölümler alt koleksiyonda değilse içerik hikâye dokümanından gelir. */
  enabled: boolean;
};

const UNAVAILABLE: ChapterLoad = { status: 'unavailable' };

/**
 * Bölüm metnini getirir ve komşu bölümleri ön belleğe alır. İnternetsiz ve
 * hiç açılmamış bölüm `unavailable` döner; bağlantı gelince (ya da "Tekrar
 * dene" ile) kendiliğinden yeniden istenir.
 */
export function useChapterContent({ storyId, chapterIndex, enabled }: Params) {
  // Metin hangi bölüme ait olduğuyla tutulur: bölüm değişirken eski metin
  // yeni sıra numarasıyla eşleşip yanlış kimlik üretmesin.
  const [loaded, setLoaded] = useState<{ index: number; text: string; unavailable: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { isOffline } = useNetworkStatus();
  const cache = useRef(new Map<number, Promise<ChapterLoad>>());

  const fetchChapter = useCallback((index: number) => {
    const cached = cache.current.get(index);
    if (cached) return cached;
    const request = storyActions.getChapterWithOfflineFallback(storyId, index).catch(() => UNAVAILABLE);
    cache.current.set(index, request);
    // Ulaşılamayan bölüm önbellekte kalmaz: bir sonraki deneme yeniden ister.
    void request.then(result => {
      if (result.status === 'unavailable' && cache.current.get(index) === request) cache.current.delete(index);
    });
    return request;
  }, [storyId]);

  const resetCache = useCallback(() => cache.current.clear(), []);
  const retry = useCallback(() => setAttempt(value => value + 1), []);

  // `isOffline` ve `attempt` bağımlılıkta: bağlantı dönünce ya da "Tekrar dene"
  // ile ulaşılamamış bölüm yeniden istenir (başarılı olan önbellekten gelir).
  useEffect(() => {
    if (!enabled) return;
    const lifecycle = { active: true };
    if (!cache.current.has(chapterIndex)) setLoaded(null);
    void fetchChapter(chapterIndex).then(result => {
      if (!lifecycle.active) return;
      setLoaded({
        index: chapterIndex,
        text: result.status === 'ok' ? result.chapter.content || '' : '',
        unavailable: result.status === 'unavailable',
      });
    });
    // Komşu bölümler önden çekilir ki ileri/geri geçiş anlık olsun.
    [chapterIndex - 1, chapterIndex + 1]
      .filter(index => index >= 0)
      .forEach(index => { void fetchChapter(index); });
    return () => { lifecycle.active = false; };
  }, [attempt, chapterIndex, enabled, fetchChapter, isOffline]);

  // Önbellekteki bölüme geçerken önceki metin bir an görünür (titreme olmasın);
  // kimlik yalnızca `bodyIndex` güncel bölümse çözülür.
  return {
    body: loaded?.unavailable ? null : loaded?.text ?? null,
    bodyIndex: loaded?.index ?? null,
    unavailable: !!loaded?.unavailable && loaded.index === chapterIndex,
    resetCache,
    retry,
  };
}
