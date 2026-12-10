import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import { useCallback, useEffect, useMemo } from 'react';
import { loadChapterPoll, setChapterPollNotify, voteChapterPoll, type PollTarget } from '../services/chapterPolls';

type Params = {
  storyId: string;
  /** Kalıcı bölüm kimliği; bilinmiyorsa anket yok (docs/V4-FAZ3-PLANI.md §2). */
  chapterId: string | null;
  /** Bölüm anahtarı (demo verisinde kimliksiz bölüm için yedek). */
  chapterKey: string | null;
  /** Bölüm ekinde `hasPoll`. */
  hasPoll: boolean;
  demo: boolean;
};

/**
 * Bölüm sonu anketi: ekinde anket olan bölümde sunucudan bir kez okunur
 * (store'da tutulur), oy ve "Haber ver" iyimser. Misafirde giriş kapısı.
 */
export function useChapterPoll({ storyId, chapterId, chapterKey, hasPoll, demo }: Params) {
  const { requireAuth } = useGuestGate();
  const id = chapterId ?? (demo ? chapterKey : null);
  const key = id ? `${demo ? 'demo:' : ''}${id}` : null;
  const target = useMemo<PollTarget | null>(() => (
    key && id && hasPoll ? { storyId, chapterId: id, key, demo } : null
  ), [demo, hasPoll, id, key, storyId]);
  const poll = useAppSelector(state => (key ? state.readerExtras.polls[key] : undefined));

  useEffect(() => {
    // Dış servisten tek seferlik okuma; sonuç store'a yazılır (ikinci istek yok).
    if (target) void loadChapterPoll(target);
  }, [target]);

  const vote = useCallback((option: number) => {
    if (target && requireAuth('feed')) void voteChapterPoll(target, option);
  }, [requireAuth, target]);
  const toggleNotify = useCallback(() => {
    if (target && poll && requireAuth('feed')) void setChapterPollNotify(target, !poll.notify);
  }, [poll, requireAuth, target]);

  return { poll: target ? poll ?? null : null, vote, toggleNotify };
}
