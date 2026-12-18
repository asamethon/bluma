import { offerPushPrompt } from '@/features/notifications/services/pushPermission';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { commentLikeSet } from '@/store/slices/storySlice';
import { storyActions } from '@/store/storyStore';
import type { Comment } from '@/types';
import { logger } from '@/utils/logger';
import { useCallback, type Dispatch } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { shownLikes } from '../utils/commentLikes';
import { replyTargetOf } from '../utils/commentReply';
import type { CommentsScreenAction, CommentsScreenState } from './commentsScreenState';
import { useCommentDelete } from './useCommentDelete';

type Params = {
  storyId: string;
  chapterIndex?: number;
  chapterId?: string;
  roots: readonly Comment[];
  state: CommentsScreenState;
  dispatch: Dispatch<CommentsScreenAction>;
};

/**
 * Yorum aksiyonları: beğeni (iyimser, hatada geri), yanıt hedefi (thread kökü + @etiket),
 * gönderim (iyimser, hatada metin girdiye geri) ve silme onayı. Bildirimler beklenmez.
 */
export function useCommentActions({ storyId, chapterIndex, chapterId, roots, state, dispatch }: Params) {
  const { t } = useTranslation();
  const store = useAppDispatch();
  const user = useAppSelector(s => (s.auth.isGuest ? null : s.auth.user));
  const liked = useAppSelector(s => s.story.likedComments);
  const deleteComment = useCommentDelete(storyId);

  const requireUser = useCallback((messageKey: string) => {
    if (user?.id) return true;
    Alert.alert(t('studio.loginRequiredTitle'), t(messageKey));
    return false;
  }, [t, user?.id]);

  const isLiked = useCallback((id: string) => state.likes[id]?.liked ?? !!liked[id], [liked, state.likes]);
  const likesOf = useCallback((comment: Comment) => shownLikes(comment.likesCount, state.likes[comment.id]), [state.likes]);

  /** `was`: satırın gösterdiği durum (geri çağrı beğeni durumuna bağlı kalmasın, satırlar yeniden çizilmesin). */
  const like = useCallback((comment: Comment, was: boolean) => {
    if (!requireUser('commentsScreen.actionLoginRequired')) return;
    dispatch({ type: 'like', id: comment.id, liked: !was, base: comment.likesCount || 0 });
    store(commentLikeSet({ id: comment.id, liked: !was }));
    const rollback = () => {
      dispatch({ type: 'likeFailed', id: comment.id });
      store(commentLikeSet({ id: comment.id, liked: was }));
    };
    void storyActions.likeComment(storyId, comment.id, !was)
      .then(result => { if (!result.success) rollback(); })
      .catch(error => { logger.error('Like comment error:', error); rollback(); });
  }, [dispatch, requireUser, store, storyId]);

  const reply = useCallback((comment: Comment) => {
    if (!requireUser('commentsScreen.commentLoginRequired')) return;
    dispatch({ type: 'reply', ...replyTargetOf(roots, comment, user?.id) });
  }, [dispatch, requireUser, roots, user?.id]);

  const cancelReply = useCallback(() => dispatch({ type: 'reply', value: null }), [dispatch]);

  const submit = useCallback(() => {
    const content = state.content.trim();
    if (!content || !user?.id || !requireUser('commentsScreen.commentLoginRequired')) return;
    const replyTo = state.replyTo;
    const id = storyActions.newCommentId(storyId);
    dispatch({ type: 'send', comment: {
      id, storyId, userId: user.id, user, content, likesCount: 0, createdAt: new Date(), sending: true, replies: [],
      ...(replyTo ? { parentId: replyTo.rootId } : {}),
      ...(typeof chapterIndex === 'number' ? { chapterIndex } : {}),
      ...(chapterId ? { chapterId } : {}),
    } });
    const failed = (message?: string) => {
      dispatch({ type: 'sendFailed', id, content: state.content, replyTo });
      Alert.alert(t('common.error'), message || t('conversations.commentFailed'));
    };
    void storyActions.addComment(storyId, content, replyTo?.rootId, chapterIndex, chapterId, undefined, id)
      .then(result => {
        if (!result.success) return failed(result.error);
        dispatch({ type: 'sent', id });
        // Cevap bildirimi bu yorumun karşılığı: izin burada istenir.
        void offerPushPrompt('comment');
      })
      .catch(error => {
        logger.error('Submit comment error:', error);
        failed();
      });
  }, [chapterId, chapterIndex, dispatch, requireUser, state.content, state.replyTo, storyId, t, user]);

  const remove = useCallback((comment: Comment) => Alert.alert(
    t('commentsScreen.deleteTitle'),
    t(comment.replies?.length ? 'commentsScreen.deleteThreadConfirm' : 'commentsScreen.deleteConfirm'),
    [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteComment(comment.id) },
    ],
  ), [deleteComment, t]);

  return { currentUser: user, isLiked, likesOf, like, reply, cancelReply, submit, remove };
}
