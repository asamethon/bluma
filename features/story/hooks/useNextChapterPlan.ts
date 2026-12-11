import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import type { NextChapterInfo } from '@/types';
import { useCallback, useEffect, useMemo } from 'react';
import { loadNextChapterStatus, setNextChapterReminder, type ReminderSource, type ReminderTarget } from '../services/nextChapterReminder';
import { useServerNow } from './useServerNow';

type Params = {
  storyId: string;
  /** Gösterilecek plan; yoksa null (sayaç durur, sunucuya gidilmez). */
  info: NextChapterInfo | null;
  /** Demo verisi: sunucuya gidilmez, sahte "42 kişi bekliyor". */
  demo: boolean;
};

/** Store anahtarı: gerçek planda hikâye; demoda plan kimliğiyle (iki demo paketi çakışmasın). */
export const nextChapterKey = (storyId: string, chapterId: string, demo: boolean) =>
  (demo ? `demo:${storyId}:${chapterId}` : storyId);

/**
 * Planlı bölümün saati ve hatırlatması: okuyucunun bölüm sonu kartı, alt çubuğu
 * (PR 3.13) ve hikâye sayfasının NextChapterBanner'ı (PR 4.6) aynı hook'u
 * çağırır. Durum store'da hikâye başına tek, sunucuya tek istek; bir yerde
 * "Hatırlat" deyince ötekiler de değişir. Kalan süre sunucu saatiyle.
 */
export function useNextChapterPlan({ storyId, info, demo }: Params) {
  const { requireAuth } = useGuestGate();
  const now = useServerNow(info ? info.publishAt : null);
  const remainingMs = info ? info.publishAt - now : 0;
  const counting = !!info && remainingMs > 0;

  const chapterId = info?.chapterId ?? null;
  const key = chapterId ? nextChapterKey(storyId, chapterId, demo) : null;
  const target = useMemo<ReminderTarget | null>(() => (
    key && chapterId ? { storyId, chapterId, key, demo } : null
  ), [chapterId, demo, key, storyId]);
  const stored = useAppSelector(state => (key ? state.readerExtras.nextChapters[key] : undefined));

  useEffect(() => {
    // Dış servisten tek seferlik okuma (misafir de okur); sonuç store'a yazılır.
    if (target && counting) void loadNextChapterStatus(target);
  }, [counting, target]);

  const toggleReminder = useCallback((source: ReminderSource) => {
    if (target && stored && requireAuth('follow')) void setNextChapterReminder(target, !stored.reminded, source);
  }, [requireAuth, stored, target]);

  return {
    info,
    /** Sunucu saatine göre şimdi (sayaç bununla yenilenir). */
    now,
    remainingMs,
    counting,
    /** Hatırlatma durumu; sunucuda plan yoksa ya da okunamadıysa null (buton çizilmez). */
    status: counting ? stored ?? null : null,
    toggleReminder,
  };
}
