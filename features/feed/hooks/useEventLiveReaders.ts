import { useLiveReaderCounts } from '@/features/presence/hooks/useLiveReaderCounts';
import { liveReaderIdsKey } from '@/features/presence/utils/liveReaders';
import type { RootState } from '@/store';
import { useAppSelector } from '@/store/hooks';

/** Listedeki olay kartlarının hikâyeleri, liste sırasıyla (ilk 50) → istek anahtarı. */
function eventStoryIdsKey(state: RootState, keys: readonly string[]): string {
  const ids: string[] = [];
  for (const key of keys) {
    const meta = state.feed.items[key];
    const post = meta && meta.type !== 'board' ? state.feed.posts[meta.postId] : undefined;
    if (post?.kind === 'event' && post.story && !post.quote) ids.push(post.story.id);
  }
  return liveReaderIdsKey(ids);
}

/**
 * Akış olay kartlarındaki "şu an okuyor" (karar §10-18): sekmenin yüklü olay
 * kartları için tek toplu yoklama. Seçici dizgi döner: liste değişmedikçe istek yok.
 */
export function useEventLiveReaders(keys: readonly string[]) {
  const idsKey = useAppSelector(state => eventStoryIdsKey(state, keys));
  useLiveReaderCounts(idsKey);
}
