import { useAppSelector } from '@/store/hooks';
import type { ThreadEntry } from '@/store/slices/feedThreadSlice';
import { useEffect } from 'react';
import { threadActions } from '../services/threadActions';

const NO_ENTRIES: ThreadEntry[] = [];

/** Gönderi detayı: kök gönderi + yanıt dalları. Açılışta (ve id değişince) sunucudan tazelenir. */
export function usePostThread(postId: string) {
  const hasPost = useAppSelector(s => !!s.feed.posts[postId]);
  const postStatus = useAppSelector(s => s.feedThreads[postId]?.post ?? 'loading');
  const entries = useAppSelector(s => s.feedThreads[postId]?.entries ?? NO_ENTRIES);
  const status = useAppSelector(s => s.feedThreads[postId]?.status ?? 'loading');
  const exhausted = useAppSelector(s => !!s.feedThreads[postId]?.exhausted);

  // Sunucu verisi: detay açılınca gönderi ve ilk yanıt sayfası çekilir.
  useEffect(() => {
    void threadActions.loadPost(postId);
    void threadActions.loadReplies(postId);
  }, [postId]);

  return {
    hasPost,
    postStatus,
    entries,
    status,
    exhausted,
    retry: () => { void threadActions.loadPost(postId); void threadActions.loadReplies(postId); },
    loadMore: () => { if (!exhausted) void threadActions.loadReplies(postId, true); },
  };
}
