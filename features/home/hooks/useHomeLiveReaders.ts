import { useLiveReaderCounts } from '@/features/presence/hooks/useLiveReaderCounts';
import { liveReaderIdsKey } from '@/features/presence/utils/liveReaders';
import type { Story } from '@/types';
import { useMemo } from 'react';
import type { HomeSection } from '../services/homeSections';

/**
 * Ana Sayfa'da rozet taşıyan hikâyeler (StoryCardFeature ve StoryRow; raf
 * kartları değil) için "şu an okuyor" yoklaması: önce bölümler, sonra kuyruk,
 * ekran sırasıyla ilk 50 hikâye tek istekte.
 */
export function useHomeLiveReaders(sections: HomeSection[], tail: Story[]) {
  const idsKey = useMemo(() => liveReaderIdsKey([
    ...sections.flatMap(section => (section.layout === 'feature' || section.layout === 'list'
      ? section.stories.map(story => story.id) : [])),
    ...tail.map(story => story.id),
  ]), [sections, tail]);
  useLiveReaderCounts(idsKey);
}
