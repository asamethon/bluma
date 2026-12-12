import type { Post } from '@/features/feed/types';
import { PREMIERE_WINDOW_MS } from '@/features/story/utils/countdown';
import { useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';
import { premiereActions } from '../services/premiereActions';
import type { RoomView } from '../types';

/** Olay kartı yayından biraz sonra yazılabilir (sync): pencereye pay. */
const SLACK_MS = 10 * 60 * 1000;

/** Olay kartının bölümü; yalnız yeni bölüm olayında ve pencere içindeyse. */
function candidateChapter(post: Post | undefined): string | null {
  if (!post || post.kind !== 'event' || post.eventType !== 'new_chapter' || !post.chapter?.id) return null;
  const age = Date.now() - Date.parse(post.createdAt);
  return age >= 0 && age < PREMIERE_WINDOW_MS + SLACK_MS ? post.chapter.id : null;
}

/**
 * Akış "Prömiyer başladı" olay kartı: yeni bölüm olayı son bir saatteyse odası
 * sorulur (`premiere` bayrağı, girişli). Oda açıksa görünümü döner; oda yoksa
 * (prömiyersiz bölüm) ya da kapandıysa null → olağan yeni bölüm kartı.
 */
export function usePremiereEvent(postId: string): RoomView | null {
  const enabled = useAppSelector(state => state.flags.values.premiere && !state.auth.isGuest && !!state.auth.user?.id);
  const chapterId = useAppSelector(state => (enabled ? candidateChapter(state.feed.posts[postId]) : null));
  const known = useAppSelector(state => (chapterId ? !!state.premiere.rooms[chapterId] : true));
  const view = useAppSelector(state => (chapterId ? state.premiere.rooms[chapterId]?.view ?? null : null));

  useEffect(() => {
    // Dış servisten tek seferlik okuma; sonuç store'da (aynı oda ikinci kez sorulmaz).
    if (chapterId && !known) void premiereActions.loadRoom(chapterId);
  }, [chapterId, known]);

  if (!view || view.closed || Date.parse(view.endsAt) <= Date.now()) return null;
  return view;
}
