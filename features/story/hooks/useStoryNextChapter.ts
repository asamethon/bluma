import { useFlag } from '@/features/flags/hooks/useFlag';
import { useAppSelector } from '@/store/hooks';
import type { NextChapterInfo, Story } from '@/types';
import { useMemo } from 'react';
import { demoScheduledChapter } from '../utils/authorDemo';
import { readNextChapter } from '../utils/chapterExtras';
import { useNextChapterPlan } from './useNextChapterPlan';

/**
 * Hikâye sayfasının sıradaki bölüm bandı (NextChapterBanner, PR 4.6):
 * `scheduledPublish` bayrağı açıkken hikâye dokümanındaki plan. Native testler ›
 * "Yazar demo verisi" açıkken her hikâyede sahte plan (sunucuya gidilmez).
 * Saat ve Hatırlat okuyucunun bölüm sonuyla ortak (`useNextChapterPlan`).
 */
export function useStoryNextChapter(story: Story) {
  const enabled = useFlag('scheduledPublish');
  const demoSince = useAppSelector(state => state.authorSchedule.demoSince);
  const raw = story.nextChapter;
  const real = useMemo(() => readNextChapter(raw), [raw]);
  const chaptersCount = story.chaptersCount || 0;
  const demo = useMemo<NextChapterInfo | null>(() => {
    if (demoSince == null) return null;
    const { chapterId, title, publishAt, premiere } = demoScheduledChapter(demoSince);
    return { chapterId, title, publishAt, premiere, number: chaptersCount + 1 };
  }, [chaptersCount, demoSince]);

  const info = enabled ? demo ?? real : null;
  return useNextChapterPlan({ storyId: story.id, info, demo: enabled && !!demo });
}
