import { useGuestGate } from '@/contexts/GuestContext';
import { offerPushPrompt } from '@/features/notifications/services/pushPermission';
import { useAppSelector } from '@/store/hooks';
import { storyActions } from '@/store/storyStore';
import type { Comment, User } from '@/types';
import { logger } from '@/utils/logger';
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { listenParagraphComments, loadLikedComments } from '../services/paragraphComments';
import { trackParagraphCommentCreate, trackParagraphCommentsOpen } from '../services/readerEvents';
import { withoutDeleting } from '../utils/deletingComments';
import { replyTargetOf } from '../utils/commentReply';
import { pendingComment, withSending } from '../utils/commentSending';
import { countWithReplies, threadComments, type ParagraphSort, type ParagraphTarget } from '../utils/paragraphComments';
import { displayedLikes, initialParagraphComments, paragraphCommentsReducer } from './paragraphCommentsState';
import { useCommentDelete } from './useCommentDelete';

type Params = {
  storyId: string;
  chapterId: string | null;
  chapterIndex: number;
  /** Açık sayfanın satırı; null iken dinleyici yok. */
  target: ParagraphTarget | null;
};

/**
 * Paragraf yorumları sayfasının verisi (PR 3.10): satırın yorumlarını dinler,
 * yazarları ve okurun beğenilerini tamamlar; yaz, yanıtla, beğen, sil.
 * Sayfa kapanınca (target null) dinleyici kapanır ve durum sıfırlanır.
 */
export function useParagraphComments({ storyId, chapterId, chapterIndex, target }: Params) {
  const { t } = useTranslation();
  const { requireAuth } = useGuestGate();
  const user = useAppSelector(state => (state.auth.isGuest ? null : state.auth.user));
  const userId = user?.id;
  const deleting = useAppSelector(state => state.story.deletingComments);
  const [state, dispatch] = useReducer(paragraphCommentsReducer, initialParagraphComments);
  const anchor = target?.anchor ?? null;
  const openedWith = target?.count ?? 0;

  useEffect(() => {
    dispatch({ type: 'reset' });
    if (anchor && chapterId) trackParagraphCommentsOpen(storyId, chapterId, openedWith);
  }, [anchor, chapterId, openedWith, storyId]);

  useEffect(() => {
    if (!anchor || !chapterId) return undefined;
    // Bu dinleyicinin ömrü boyunca tamamlanan yazar/beğeni kimlikleri (tekrar okunmaz).
    const seen = new Set<string>();
    const checked = new Set<string>();
    return listenParagraphComments(storyId, chapterId, anchor, state.sort, comments => {
      dispatch({ type: 'comments', value: comments });
      const authors = [...new Set(comments.map(comment => comment.userId))].filter(id => !seen.has(id));
      authors.forEach(id => seen.add(id));
      if (authors.length) {
        void Promise.all(authors.map(id => storyActions.getUserById(id)))
          .then(users => dispatch({ type: 'users', value: users.filter((user): user is User => !!user) }));
      }
      const unchecked = comments.map(comment => comment.id).filter(id => !checked.has(id));
      unchecked.forEach(id => checked.add(id));
      if (userId && unchecked.length) {
        void loadLikedComments(storyId, unchecked, userId).then(ids => dispatch({ type: 'liked', value: ids }));
      }
    }, () => dispatch({ type: 'failed' }));
  }, [anchor, chapterId, state.sort, storyId, userId]);

  const unsaved = !!target && !chapterId;
  const thread = useMemo(() => {
    // Kalıcı kimliği olmayan bölümde (demo) yorum yok: dinleyici kurulmaz, boş hâl görünür.
    if (unsaved) return [];
    if (!state.comments) return null;
    const withUsers = state.comments.map(comment => ({ ...comment, user: state.users[comment.userId] ?? comment.user }));
    return withoutDeleting(withSending(threadComments(withUsers, state.sort), state.sending), deleting);
  }, [deleting, state.comments, state.sending, state.sort, state.users, unsaved]);

  const like = useCallback((comment: Comment) => {
    if (!requireAuth('comment')) return;
    const liked = !state.liked[comment.id];
    dispatch({ type: 'like', id: comment.id, liked, base: comment.likesCount || 0 });
    void storyActions.likeComment(storyId, comment.id, liked)
      .then(result => { if (!result.success) dispatch({ type: 'likeFailed', id: comment.id }); })
      .catch(() => dispatch({ type: 'likeFailed', id: comment.id }));
  }, [requireAuth, state.liked, storyId]);

  // İyimser gönderim (ana ekranla aynı): satır "gönderiliyor" görünür, hatada metin geri gelir.
  const submit = useCallback(() => {
    const content = state.draft.trim();
    if (!content || !target || !chapterId || !user || !requireAuth('comment')) return;
    const replyTo = state.replyTo;
    const id = storyActions.newCommentId(storyId);
    const paragraph = { paragraphKey: target.anchor, paragraphOrder: target.order, paragraphExcerpt: target.excerpt };
    dispatch({ type: 'send', comment: pendingComment({
      id, storyId, userId: user.id, user, content, chapterIndex, chapterId, ...paragraph,
    }, replyTo) });
    const failed = (message?: string) => {
      dispatch({ type: 'sendFailed', id, content: state.draft, replyTo });
      Alert.alert(t('common.error'), message || t('conversations.commentFailed'));
    };
    void storyActions.addComment(storyId, content, replyTo?.rootId, chapterIndex, chapterId, paragraph, id)
      .then(result => {
        if (!result.success) return failed(result.error);
        dispatch({ type: 'sent', id });
        trackParagraphCommentCreate(target.source ?? 'sheet');
        void offerPushPrompt('comment');
      })
      .catch(error => {
        logger.error('Paragraph comment error:', error);
        failed();
      });
  }, [chapterId, chapterIndex, requireAuth, state.draft, state.replyTo, storyId, t, target, user]);

  const reply = useCallback((comment: Comment) => {
    if (!requireAuth('comment')) return;
    dispatch({ type: 'reply', ...replyTargetOf(thread ?? [], comment, userId) });
  }, [requireAuth, thread, userId]);
  const toggle = useCallback((rootId: string) => dispatch({ type: 'toggle', rootId }), []);
  const cancelReply = useCallback(() => dispatch({ type: 'reply', value: null }), []);

  const deleteComment = useCommentDelete(storyId);
  const remove = useCallback((comment: Comment) => deleteComment(comment.id), [deleteComment]);
  const confirmRemove = useCallback((comment: Comment) => Alert.alert(
    t('commentsScreen.deleteTitle'),
    t(comment.replies?.length ? 'commentsScreen.deleteThreadConfirm' : 'commentsScreen.deleteConfirm'),
    [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => remove(comment) },
    ],
  ), [remove, t]);

  return {
    sort: state.sort,
    thread,
    failed: state.failed,
    total: thread ? countWithReplies(thread) : null,
    draft: state.draft,
    replyTo: state.replyTo,
    sendingIds: new Set(state.sending.map(item => item.id)),
    userId,
    isLiked: (id: string) => !!state.liked[id],
    likesOf: (comment: Comment) => displayedLikes(state, comment),
    setSort: (value: ParagraphSort) => dispatch({ type: 'sort', value }),
    setDraft: (value: string) => dispatch({ type: 'draft', value }),
    expanded: state.expanded,
    mine: state.mine,
    reply,
    toggle,
    cancelReply,
    like,
    remove,
    confirmRemove,
    submit,
  };
}
