import { offerPushPrompt } from '@/features/notifications/services/pushPermission';
import { useAppSelector } from '@/store/hooks';
import { storyActions } from '@/store/storyStore';
import { logger } from '@/utils/logger';
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import type { Comment } from '@/types';
import { belongsToChapter } from '../utils/chapterIdentity';
import { withoutDeleting } from '../utils/deletingComments';
import { countWithReplies } from '../utils/paragraphComments';
import { useCommentDelete } from './useCommentDelete';
import { useCommentParagraphRedirect } from './useCommentParagraphRedirect';
import { useParagraphCommentVisibility } from './useParagraphCommentVisibility';

const EMPTY_COMMENTS: Comment[] = [];

export type ReportTarget = { targetId: string; reportedUserId?: string } | null;
type State = {
  content: string;
  replyingTo: string | null;
  submitting: boolean;
  reportTarget: ReportTarget;
  filterChapter: boolean;
};
type Action =
  | { type: 'content'; value: string }
  | { type: 'reply'; value: string | null }
  | { type: 'submitting'; value: boolean }
  | { type: 'report'; value: ReportTarget }
  | { type: 'filter'; value: boolean }
  | { type: 'submitted' };

const reducer = (state: State, action: Action): State => {
  if (action.type === 'content') return { ...state, content: action.value };
  if (action.type === 'reply') return { ...state, replyingTo: action.value };
  if (action.type === 'submitting') return { ...state, submitting: action.value };
  if (action.type === 'report') return { ...state, reportTarget: action.value };
  if (action.type === 'filter') return { ...state, filterChapter: action.value };
  return { ...state, content: '', replyingTo: null };
};

/** `focus`: listede odaklanılan yorum (bildirim); satırı yerindeyse okuyucuya yönlenir. */
type Focus = { commentId?: string; skip: boolean };

export function useComments(storyId: string, chapterIndex?: number, chapterId?: string, focus?: Focus) {
  const { t } = useTranslation();
  const currentUser = useAppSelector(state => state.auth.user);
  const comments = useAppSelector(state => state.story.storyComments) || EMPTY_COMMENTS;
  const hasMore = useAppSelector(state => state.story.storyCommentsHasMore);
  const deleting = useAppSelector(state => state.story.deletingComments);
  const deleteComment = useCommentDelete(storyId);
  const [state, dispatch] = useReducer(reducer, {
    content: '', replyingTo: null, submitting: false, reportTarget: null,
    filterChapter: chapterIndex !== undefined,
  });

  const focusId = focus?.commentId;
  useEffect(() => {
    storyActions.setupCommentsListener(storyId, undefined, focusId);
    return storyActions.cleanupCommentsListener;
  }, [storyId, focusId]);

  // Satırı yerinde duran paragraf yorumları iki sekmede de gizli (okuyucudaki işaretinde);
  // satırı kaybolanlar alıntısıyla kalır. Başlıktaki sayı listede görünenle aynı.
  const { hidden, linkOf, settled } = useParagraphCommentVisibility(storyId, comments);
  const visible = useMemo(() => withoutDeleting(comments, deleting).filter(comment => !hidden(comment)
    && (!state.filterChapter || chapterIndex === undefined || belongsToChapter(comment, chapterIndex, chapterId))),
  [chapterId, chapterIndex, comments, deleting, hidden, state.filterChapter]);
  const visibleCount = useMemo(() => countWithReplies(visible), [visible]);
  useCommentParagraphRedirect(storyId, focus?.commentId, comments, linkOf, !!focus?.skip);

  const requireUser = useCallback((messageKey: string) => {
    if (currentUser?.id) return true;
    Alert.alert(t('studio.loginRequiredTitle'), t(messageKey));
    return false;
  }, [currentUser?.id, t]);

  const like = useCallback((commentId: string) => {
    if (!requireUser('commentsScreen.actionLoginRequired')) return;
    void storyActions.likeComment(storyId, commentId).catch(error => logger.error('Like comment error:', error));
  }, [requireUser, storyId]);

  const remove = useCallback((commentId: string) => Alert.alert(
    t('commentsScreen.deleteTitle'),
    t('commentsScreen.deleteConfirm'),
    [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'), style: 'destructive', onPress: () => deleteComment(commentId),
      },
    ],
  ), [deleteComment, t]);

  const submit = useCallback(async () => {
    if (!state.content.trim() || !requireUser('commentsScreen.commentLoginRequired')) return;
    dispatch({ type: 'submitting', value: true });
    try {
      const result = await storyActions.addComment(
        storyId, state.content, state.replyingTo || undefined, chapterIndex, chapterId,
      );
      if (result.success) {
        dispatch({ type: 'submitted' });
        // Cevap bildirimi bu yorumun karşılığı: izin burada istenir.
        void offerPushPrompt('comment');
      }
      else Alert.alert(t('common.error'), result.error || t('conversations.commentFailed'));
    } catch (error) {
      logger.error('Submit comment error:', error);
      Alert.alert(t('common.error'), t('conversations.commentFailed'));
    } finally {
      dispatch({ type: 'submitting', value: false });
    }
  }, [chapterId, chapterIndex, requireUser, state.content, state.replyingTo, storyId, t]);

  const closeReport = useCallback(() => dispatch({ type: 'report', value: null }), []);
  const report = useCallback((value: Exclude<ReportTarget, null>) => dispatch({ type: 'report', value }), []);
  const setContent = useCallback((value: string) => dispatch({ type: 'content', value }), []);
  const setFilterChapter = useCallback((value: boolean) => dispatch({ type: 'filter', value }), []);
  const setReplyingTo = useCallback((value: string | null) => dispatch({ type: 'reply', value }), []);

  return {
    ...state,
    comments,
    currentUser,
    hasMore,
    visible,
    visibleCount,
    settled,
    closeReport,
    loadMore: storyActions.loadMoreComments,
    like,
    remove,
    report,
    setContent,
    setFilterChapter,
    setReplyingTo,
    submit,
  };
}
