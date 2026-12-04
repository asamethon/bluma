import { useAppSelector } from '@/store/hooks';
import type { RootState } from '@/store';
import { useMemo } from 'react';
import { interleaveSuggestions, pickSuggestions, suggestionKey, suggestionSlots } from '../utils/suggestions';
import { useStoryRanking } from './useStoryRanking';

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
 * Senin İçin'e hikâye öneri kartları: zevke göre önce, sonra popüler. Akışta
 * görünen hikâye önerilmez. Kalanlar liste sonu rafına gider (aynı hikâye iki
 * kez çıkmaz).
 */
export function useFeedSuggestions(keys: string[], enabled: boolean) {
  const userId = useAppSelector(s => s.auth.user?.id);
  const inList = useAppSelector(s => storiesInList(s, keys));
  const { recommended, popular, reading } = useStoryRanking(enabled);

  const ranked = useMemo(() => {
    if (!enabled) return [];
    const exclude = new Set([...(inList ? inList.split(',') : []), ...reading.map(story => story.id)]);
    return pickSuggestions({ recommended, popular, exclude, ownId: userId });
  }, [enabled, inList, popular, reading, recommended, userId]);

  return useMemo(() => {
    const used = Math.min(suggestionSlots(keys.length), ranked.length);
    return {
      rows: enabled ? interleaveSuggestions(keys, ranked.slice(0, used).map(suggestionKey)) : keys,
      shelf: ranked.slice(used).map(entry => entry.story),
    };
  }, [enabled, keys, ranked]);
}
