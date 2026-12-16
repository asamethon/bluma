import { useAppSelector } from '@/store/hooks';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { questionActions } from '../services/questionActions';
import type { QuestionStatus } from '../types';

/** Gelen kutusunun bir sekmesi: odak kazanınca yenilenir, sona yaklaşınca devamı. */
export function useQuestionInbox(status: QuestionStatus) {
  const ids = useAppSelector(state => state.questions.inbox[status].ids);
  const loadStatus = useAppSelector(state => state.questions.inbox[status].status);
  const hasMore = useAppSelector(state => !!state.questions.inbox[status].cursor);

  useFocusEffect(useCallback(() => {
    void questionActions.loadInbox(status);
  }, [status]));

  const loadMore = useCallback(() => void questionActions.loadInbox(status, true), [status]);
  const refresh = useCallback(() => void questionActions.loadInbox(status), [status]);
  return { ids, status: loadStatus, hasMore, loadMore, refresh };
}

/**
 * Yanıt bekleyen soru sayısı (Stüdyo ve profil menüsü girişi). Odak kazanınca
 * ilk sayfa okunur; bayrak kapalıysa ya da bilinmiyorsa `null`.
 */
export function usePendingQuestions(enabled: boolean): number | null {
  const count = useAppSelector(state => (enabled ? state.questions.pendingCount : null));
  useFocusEffect(useCallback(() => {
    if (enabled) void questionActions.loadInbox('pending');
  }, [enabled]));
  return count;
}
