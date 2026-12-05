import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { postRevealed, postVeiled } from '@/store/slices/spoilerSlice';
import { useCallback, useEffect } from 'react';
import { trackSpoilerReveal } from '../services/feedEvents';
import { ensureProgress } from '../services/spoilerProgress';
import { isVeiled } from '../utils/spoiler';

/**
 * Bir gönderinin spoiler durumu: örtülü mü, okur kaçıncı bölümde, bu oturumda
 * açıldı mı. Gerekirse hikâyenin okuma ilerlemesini bir kez yükletir.
 * `shown`: örtülmesi gerekirken okur "Yine de göster" demiş (künye + Gizle).
 */
export function useSpoilerVeil(postId: string) {
  const dispatch = useAppDispatch();
  const storyId = useAppSelector(s => s.feed.posts[postId]?.chapterLink?.storyId ?? null);
  const chapterNumber = useAppSelector(s => s.feed.posts[postId]?.chapterLink?.chapterNumber ?? null);
  const storyAuthorId = useAppSelector(s => s.feed.posts[postId]?.chapterLink?.storyAuthorId ?? null);
  const spoiler = useAppSelector(s => !!s.feed.posts[postId]?.spoiler);
  const theory = useAppSelector(s => !!s.feed.posts[postId]?.theory);
  const authorId = useAppSelector(s => s.feed.posts[postId]?.author.id ?? '');
  const viewerId = useAppSelector(s => s.auth.user?.id ?? null);
  const reached = useAppSelector(s => (storyId ? s.spoiler.reached[storyId] : undefined));
  const revealed = useAppSelector(s => !!s.spoiler.revealed[postId]);

  const covers = isVeiled({ spoiler, link: { chapterNumber, storyAuthorId }, authorId, viewerId, reached });
  const needsProgress = !!storyId && spoiler && !!chapterNumber && reached === undefined;

  // Sunucu verisi değil, cihazdaki okuma ilerlemesi: hikâye başına bir kez, idempotent.
  useEffect(() => {
    if (needsProgress && storyId) void ensureProgress(storyId);
  }, [needsProgress, storyId]);

  const reveal = useCallback(() => {
    dispatch(postRevealed(postId));
    trackSpoilerReveal(postId, theory);
  }, [dispatch, postId, theory]);
  const hide = useCallback(() => dispatch(postVeiled(postId)), [dispatch, postId]);

  return {
    veiled: covers && !revealed,
    shown: covers && revealed,
    storyId,
    chapterNumber,
    reached: reached ?? 0,
    reveal,
    hide,
  };
}
