import { useAppSelector } from '@/store/hooks';
import { useEffect, useMemo } from 'react';
import { loadNextChapterStatus } from '../services/nextChapterReminder';
import { watchScheduledChapter } from '../services/scheduledChapterReads';
import { demoScheduledChapter, demoScheduledWaiting } from '../utils/authorDemo';

/**
 * Yazarın planlı bölümü (Stüdyo satırı ve planlı bölüm menüsü, PR 4.7):
 * canlı künye (sunucu yayınlayınca `null`) ve "N kişi bekliyor". Yazar demo
 * verisi açıkken her hikâyede sahte plan döner.
 */
export function useAuthorSchedule(storyId: string | null) {
  const demoSince = useAppSelector(state => state.authorSchedule.demoSince);
  const real = useAppSelector(state => (storyId ? state.authorSchedule.byStory[storyId] : undefined));
  const status = useAppSelector(state => (storyId ? state.readerExtras.nextChapters[storyId] : undefined));
  const demo = useMemo(() => (demoSince == null ? null : demoScheduledChapter(demoSince)), [demoSince]);
  const chapterId = real?.chapterId ?? null;

  useEffect(() => (storyId ? watchScheduledChapter(storyId) : undefined), [storyId]);

  useEffect(() => {
    // Bekleyen sayısı Akış servisinden bir kez (Faz 3 `next-chapter` ucu).
    if (storyId && chapterId) void loadNextChapterStatus({ storyId, chapterId, key: storyId, demo: false });
  }, [chapterId, storyId]);

  if (demo) return { scheduled: demo, waiting: demoScheduledWaiting().waiting, loaded: true, demo: true };
  return {
    scheduled: real ?? null,
    waiting: status && status.chapterId === chapterId ? status.waiting : null,
    loaded: real !== undefined,
    demo: false,
  };
}
