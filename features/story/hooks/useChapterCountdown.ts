import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import type { NextChapterInfo } from '@/types';
import { useCallback, useEffect, useMemo } from 'react';
import { loadNextChapterStatus, setNextChapterReminder, type ReminderTarget } from '../services/nextChapterReminder';
import { useServerNow } from './useServerNow';

type Params = {
  storyId: string;
  /** Hikâye dokümanındaki plan (demo'da sabit paket). */
  nextChapter: NextChapterInfo | null;
  /** Okunan bölümün sırası (0 tabanlı): plan bu bölümün hemen ardından mı. */
  chapterIndex: number;
  demo: boolean;
};

/**
 * Planlı sonraki bölümün geri sayımı ve hatırlatması (PR 3.13). Bölüm sonu kartı
 * ve alt çubuk aynı hook'u çağırır: durum store'da tek, sunucuya tek istek.
 * Geri sayım sunucu saatiyle; plan bu bölümün hemen ardından değilse yok.
 */
export function useChapterCountdown({ storyId, nextChapter, chapterIndex, demo }: Params) {
  const { requireAuth } = useGuestGate();
  const info = nextChapter && nextChapter.number === chapterIndex + 2 ? nextChapter : null;
  const now = useServerNow(info ? info.publishAt : null);
  const remainingMs = info ? info.publishAt - now : 0;
  const counting = !!info && remainingMs > 0;

  const key = info ? `${demo ? 'demo:' : ''}${storyId}` : null;
  const target = useMemo<ReminderTarget | null>(() => (
    key && info ? { storyId, chapterId: info.chapterId, key, demo } : null
  ), [demo, info, key, storyId]);
  const stored = useAppSelector(state => (key ? state.readerExtras.nextChapters[key] : undefined));

  useEffect(() => {
    // Dış servisten tek seferlik okuma (misafir de okur); sonuç store'a yazılır.
    if (target && counting) void loadNextChapterStatus(target);
  }, [counting, target]);

  const toggleReminder = useCallback((source: 'chapter_end' | 'bottom_bar') => {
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
