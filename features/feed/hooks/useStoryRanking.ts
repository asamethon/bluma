import { useStoryVisibility } from '@/features/story/hooks/useStoryVisibility';
import { calculatePopularityScore } from '@/features/story/services/discover/popularity';
import { getRecommendations } from '@/features/story/services/recommendations';
import i18n from '@/i18n';
import { useAppSelector } from '@/store/hooks';
import { storyActions } from '@/store/storyStore';
import type { Story } from '@/types';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';

export type StoryRanking = { recommended: Story[]; popular: Story[]; reading: Story[] };
const NONE: StoryRanking = { recommended: [], popular: [], reading: [] };

/**
 * Akıştaki önerilerin ortak havuzu: Ana Sayfa'nın yüklediği hikâyeler (ek okuma
 * yok, 10 dk önbellek), zevke göre ve popülerliğe göre sıralı. Öneri kartı ve
 * boş Takip'teki yazar önerileri ikisi de buradan beslenir.
 */
export function useStoryRanking(enabled: boolean): StoryRanking {
  const userId = useAppSelector(s => s.auth.user?.id);
  const interests = useAppSelector(s => s.auth.user?.interests);
  const liked = useAppSelector(s => s.story.likedStories);
  const continueReading = useAppSelector(s => s.story.continueReading);
  const rawStories = useAppSelector(s => s.story.stories);
  const visible = useStoryVisibility();

  useFocusEffect(useCallback(() => {
    if (enabled) void storyActions.loadStoriesFeed();
  }, [enabled]));

  return useMemo(() => {
    if (!enabled) return NONE;
    const pool = visible(rawStories);
    const reading = continueReading.map(entry => entry.story);
    const recommended = userId
      ? getRecommendations(pool, { likedStories: liked, readingStories: reading, interests: interests || [], userId }, i18n.language, 30)
      : [];
    const popular = [...pool].sort((a, b) => calculatePopularityScore(b) - calculatePopularityScore(a));
    return { recommended, popular, reading };
  }, [continueReading, enabled, interests, liked, rawStories, userId, visible]);
}
