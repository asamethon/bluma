import { useStoryVisibility } from '@/features/story/hooks/useStoryVisibility';
import { calculatePopularityScore } from '@/features/story/services/discover/popularity';
import { getRecommendations } from '@/features/story/services/recommendations';
import i18n from '@/i18n';
import { useAppSelector } from '@/store/hooks';
import { storyActions } from '@/store/storyStore';
import type { RootState } from '@/store';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { interleaveSuggestions, pickSuggestions, suggestionKey, suggestionSlots } from '../utils/suggestions';

/** Listede zaten görünen hikâyeler, virgülle (primitive: her beğenide yeniden hesaplanmasın). */
const storiesInList = (state: RootState, keys: string[]) => {
  const ids = new Set<string>();
  for (const key of keys) {
    const meta = state.feed.items[key];
    const post = meta && meta.type !== 'board' ? state.feed.posts[meta.postId] : undefined;
    if (post?.story) ids.add(post.story.id);
  }
  return [...ids].sort().join(',');
};

/**
 * Senin İçin'e hikâye öneri kartları: Ana Sayfa'nın yüklediği havuzdan (ek okuma
 * yok, 10 dk önbellek), zevke göre önce, sonra popüler. Akışta görünen hikâye
 * önerilmez. Kalanlar liste sonu rafına gider (aynı hikâye iki kez çıkmaz).
 */
export function useFeedSuggestions(keys: string[], enabled: boolean) {
  const userId = useAppSelector(s => s.auth.user?.id);
  const interests = useAppSelector(s => s.auth.user?.interests);
  const liked = useAppSelector(s => s.story.likedStories);
  const continueReading = useAppSelector(s => s.story.continueReading);
  const rawStories = useAppSelector(s => s.story.stories);
  const inList = useAppSelector(s => storiesInList(s, keys));
  const visible = useStoryVisibility();

  useFocusEffect(useCallback(() => {
    if (enabled) void storyActions.loadStoriesFeed();
  }, [enabled]));

  const ranked = useMemo(() => {
    if (!enabled) return [];
    const pool = visible(rawStories);
    const reading = continueReading.map(entry => entry.story);
    const recommended = userId
      ? getRecommendations(pool, { likedStories: liked, readingStories: reading, interests: interests || [], userId }, i18n.language, 30)
      : [];
    const popular = [...pool].sort((a, b) => calculatePopularityScore(b) - calculatePopularityScore(a));
    const exclude = new Set([...(inList ? inList.split(',') : []), ...reading.map(story => story.id)]);
    return pickSuggestions({ recommended, popular, exclude, ownId: userId });
  }, [continueReading, enabled, inList, interests, liked, rawStories, userId, visible]);

  return useMemo(() => {
    const used = Math.min(suggestionSlots(keys.length), ranked.length);
    return {
      rows: enabled ? interleaveSuggestions(keys, ranked.slice(0, used).map(suggestionKey)) : keys,
      shelf: ranked.slice(used).map(entry => entry.story),
    };
  }, [enabled, keys, ranked]);
}
