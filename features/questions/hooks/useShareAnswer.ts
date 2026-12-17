import { feedApi } from '@/features/feed/services/feedApi';
import { shareCardHref } from '@/features/sharecards/utils/cardSpec';
import { store } from '@/store';
import { useAppSelector } from '@/store/hooks';
import { logger } from '@/utils/logger';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback } from 'react';
import type { Question } from '../types';
import { qaCardSpec } from '../utils/share';

/** Yanıtlanmış soruyu Soru-Cevap kartıyla paylaş: yanıt metni Akış gönderisinden (store'da yoksa sunucudan). */
export function useShareAnswer() {
  const router = useRouter();
  const userId = useAppSelector(state => state.auth.user?.id ?? '');
  const name = useAppSelector(state => state.auth.user?.displayName ?? '');

  return useCallback(async (question: Question, replace = false) => {
    const postId = question.answerPostId;
    if (!postId) return;
    try {
      const post = store.getState().feed.posts[postId] ?? (await feedApi.post(postId)).post;
      const href = shareCardHref(qaCardSpec(question, post.body, { id: userId, displayName: name }));
      if (replace) router.replace(href);
      else router.push(href);
    } catch (error) {
      logger.debug('[questions] yanıt gönderisi okunamadı:', error);
    }
  }, [name, router, userId]);
}
