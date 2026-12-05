import { useAppSelector } from '@/store/hooks';
import { useMemo } from 'react';
import { linkableStories, type LinkableStory } from '../utils/chapterOptions';

/** "Bölüme bağla" için hikâyeler: okumakta oldukların ve kendi yayımladıkların. */
export function useLinkableStories(): LinkableStory[] {
  const reading = useAppSelector(s => s.story.continueReading);
  const own = useAppSelector(s => s.story.publishedUserStories);
  return useMemo(() => linkableStories(reading, own), [own, reading]);
}
