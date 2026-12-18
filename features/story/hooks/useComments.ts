import { useAppSelector } from '@/store/hooks';
import { storyActions } from '@/store/storyStore';
import type { Comment } from '@/types';
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { belongsToChapter } from '../utils/chapterIdentity';
import { countThreads, threadOf, threadRows } from '../utils/commentThreads';
import { withoutDeleting } from '../utils/deletingComments';
import { withSending } from '../utils/commentSending';
import { commentsScreenReducer, initialCommentsScreen, type ReportTarget } from './commentsScreenState';
import { useCommentActions } from './useCommentActions';
import { useCommentParagraphRedirect } from './useCommentParagraphRedirect';
import { useParagraphCommentVisibility } from './useParagraphCommentVisibility';

const EMPTY_COMMENTS: Comment[] = [];
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** `focus`: listede odaklanılan yorum (bildirim); satırı yerindeyse okuyucuya yönlenir. */
type Focus = { commentId?: string; skip: boolean };

/**
 * Hikâye yorumları ekranı: iki seviyeli thread'ler (kök + düz yanıtlar), katlama,
 * iyimser gönderim ve beğeni. Görünen satırlar render'da türetilir (bkz. threadRows).
 */
export function useComments(storyId: string, chapterIndex?: number, chapterId?: string, focus?: Focus) {
  const username = useAppSelector(state => state.auth.user?.username);
  const comments = useAppSelector(state => state.story.storyComments) || EMPTY_COMMENTS;
  const hasMore = useAppSelector(state => state.story.storyCommentsHasMore);
  const deleting = useAppSelector(state => state.story.deletingComments);
  const [state, dispatch] = useReducer(commentsScreenReducer, chapterIndex !== undefined, initialCommentsScreen);

  const focusId = focus?.commentId;
  useEffect(() => {
    storyActions.setupCommentsListener(storyId, undefined, focusId);
    return storyActions.cleanupCommentsListener;
  }, [storyId, focusId]);

  // Satırı yerinde duran paragraf yorumları iki sekmede de gizli (okuyucudaki işaretinde);
  // satırı kaybolanlar alıntısıyla kalır. Başlıktaki sayı listede görünenle aynı.
  const { hidden, linkOf, settled } = useParagraphCommentVisibility(storyId, comments);
  const roots = useMemo(() => withoutDeleting(withSending(comments.filter(comment => !hidden(comment)
    && (!state.filterChapter || chapterIndex === undefined || belongsToChapter(comment, chapterIndex, chapterId))),
  state.sending), deleting), [chapterId, chapterIndex, comments, deleting, hidden, state.filterChapter, state.sending]);
  useCommentParagraphRedirect(storyId, focusId, comments, linkOf, !!focus?.skip);

  // Odak: bildirimden gelinen yorum; yoksa okurun @etiketlendiği ilk yorum.
  const highlightId = useMemo(() => {
    if (focusId) return focusId;
    if (!username) return null;
    const mention = new RegExp(`@${escape(username)}\\b`, 'i');
    for (const root of roots) {
      const hit = [root, ...(root.replies ?? [])].find(item => mention.test(item.content || ''));
      if (hit) return hit.id;
    }
    return null;
  }, [focusId, roots, username]);

  const focusRoot = highlightId ? threadOf(roots, highlightId)?.id : undefined;
  const rows = useMemo(() => {
    const pinned = new Set(state.mine);
    if (highlightId) pinned.add(highlightId);
    // Bildirimden gelinen yanıtın thread'i açık başlar (okur kapatabilir).
    const isExpanded = (rootId: string) => !!state.expanded[rootId] || (rootId === focusRoot && !state.expanded[`-${rootId}`]);
    return threadRows(roots, isExpanded, pinned);
  }, [focusRoot, highlightId, roots, state.expanded, state.mine]);

  const toggle = useCallback((rootId: string) => {
    // Odak thread'i kendiliğinden açık: kapatmak için ayrı bir işaret tutulur.
    dispatch({ type: 'toggle', rootId: rootId === focusRoot ? `-${rootId}` : rootId });
  }, [focusRoot]);
  const sendingIds = useMemo(() => new Set(state.sending.map(item => item.id)), [state.sending]);
  const actions = useCommentActions({ storyId, chapterIndex, chapterId, roots, state, dispatch });
  const closeReport = useCallback(() => dispatch({ type: 'report', value: null }), []);
  const report = useCallback((value: Exclude<ReportTarget, null>) => dispatch({ type: 'report', value }), []);
  const setContent = useCallback((value: string) => dispatch({ type: 'content', value }), []);
  const setFilterChapter = useCallback((value: boolean) => dispatch({ type: 'filter', value }), []);

  return {
    content: state.content,
    replyTo: state.replyTo,
    reportTarget: state.reportTarget,
    filterChapter: state.filterChapter,
    sendingIds,
    rows,
    count: countThreads(roots),
    hasMore,
    settled,
    highlightId,
    ...actions,
    toggle,
    closeReport,
    loadMore: storyActions.loadMoreComments,
    report,
    setContent,
    setFilterChapter,
  };
}
