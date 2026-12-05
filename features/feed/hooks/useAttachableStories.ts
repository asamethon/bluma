import { useAppSelector } from '@/store/hooks';
import type { Story } from '@/types';
import { useMemo } from 'react';

const SAME = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * Gönderiye iliştirilebilecek hikâyeler: önce okumakta oldukların, sonra
 * kendi yayımladıkların (tekrarsız). Gizli ve +18 hikâyeler önerilmez.
 */
export function useAttachableStories(): Story[] {
  const reading = useAppSelector(s => s.story.continueReading.map(entry => entry.story), SAME);
  const own = useAppSelector(s => s.story.publishedUserStories);
  return useMemo(() => {
    const seen = new Set<string>();
    return [...reading, ...own].filter(story => {
      if (seen.has(story.id) || story.isHidden || story.targetAudience === 'adult') return false;
      seen.add(story.id);
      return true;
    });
  }, [own, reading]);
}
