import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import { useAppSelector } from '@/store/hooks';
import type { ChapterCommentStats, ChapterExtras, NextChapterInfo, Story } from '@/types';
import { useEffect, useMemo } from 'react';
import { loadChapterExtras } from '../services/chapterExtras';
import { readNextChapter } from '../utils/chapterExtras';
import { buildReaderDemo } from '../utils/readerDemo';

type Params = {
  story: Story | null;
  /** Kalıcı bölüm kimliği; null ise (kimlik bilinmiyor) ek gösterilmez. */
  chapterId: string | null;
  chapterIndex: number;
  /** `chapterStats` okuması (beğeniyle aynı doküman). */
  stats: ChapterCommentStats | null;
  paragraphs: readonly string[];
};

export type ReaderExtras = {
  extras: ChapterExtras | null;
  nextChapter: NextChapterInfo | null;
  stats: ChapterCommentStats | null;
  demo: boolean;
  /**
   * Bölüme bağlı cihaz kayıtlarının anahtarı (ruh hali önerisini kapatma):
   * kalıcı bölüm kimliği; demo verisinde kimliksiz eski bölüm için yedek.
   */
  chapterKey: string | null;
};

/**
 * Okuyucunun yeni parçalarının verisi: bölüm ekleri (şarkı, ruh hali, anket,
 * prömiyer), planlı sonraki bölüm ve paragraf sayaçları. Ekler yalnız onları
 * kullanan bir bayrak açıkken okunur (kapalıyken Firestore maliyeti yok).
 * Demo verisi açıkken (iç build) gerçek veri yerine sabit paket döner.
 */
export function useReaderExtras({ story, chapterId, chapterIndex, stats, paragraphs }: Params): ReaderExtras {
  const demoEnabled = useAppSelector(state => state.readerExtras.demo) && isInternalBuild;
  const quickCountdown = useAppSelector(state => state.readerExtras.demoQuickCountdown);
  const needsExtras = useAppSelector(state => {
    const flags = state.flags.values;
    return flags.chapterSong || flags.ambience || flags.chapterEnd || flags.premiere;
  });
  const stored = useAppSelector(state => (chapterId ? state.readerExtras.byChapter[chapterId] : undefined));
  const storyId = story?.id;
  const shouldLoad = !demoEnabled && needsExtras && !!storyId && !!chapterId && !stored;

  useEffect(() => {
    // Dış sistemden tek seferlik okuma; sonuç store'a yazılır, tekrar istek yok.
    if (shouldLoad && storyId && chapterId) void loadChapterExtras(storyId, chapterId);
  }, [chapterId, shouldLoad, storyId]);

  const demo = useMemo(() => (
    demoEnabled ? buildReaderDemo({ paragraphs, chapterNumber: chapterIndex + 1, now: Date.now(), quickCountdown }) : null
  ), [chapterIndex, demoEnabled, paragraphs, quickCountdown]);
  const rawNext = story?.nextChapter;
  const nextChapter = useMemo(() => readNextChapter(rawNext), [rawNext]);

  if (demo) {
    const chapterKey = chapterId ?? `demo-${storyId}-${chapterIndex}`;
    return { extras: demo.extras, nextChapter: demo.nextChapter, stats: demo.stats, demo: true, chapterKey };
  }
  return {
    extras: chapterId && needsExtras ? stored ?? null : null,
    nextChapter,
    stats: chapterId ? stats : null,
    demo: false,
    chapterKey: chapterId,
  };
}
