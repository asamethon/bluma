import type { Comment } from '@/types';
import { nextLike, type PendingLike } from '../utils/commentLikes';
import { draftForReply, type ReplyTarget } from '../utils/commentReply';
import { sendFailed, sendSettled, sendStarted } from '../utils/commentSending';

export type { ReplyTarget };
export type ReportTarget = { targetId: string; reportedUserId?: string } | null;

export type CommentsScreenState = {
  content: string;
  replyTo: ReplyTarget | null;
  sending: Comment[];
  mine: string[];
  expanded: Record<string, true>;
  likes: Record<string, PendingLike>;
  reportTarget: ReportTarget;
  filterChapter: boolean;
};

export type CommentsScreenAction =
  | { type: 'content'; value: string }
  | { type: 'reply'; value: ReplyTarget | null; mention?: string }
  | { type: 'send'; comment: Comment }
  | { type: 'sent'; id: string }
  | { type: 'sendFailed'; id: string; content: string; replyTo: ReplyTarget | null }
  | { type: 'toggle'; rootId: string }
  | { type: 'expand'; rootId: string }
  | { type: 'like'; id: string; liked: boolean; base: number }
  | { type: 'likeFailed'; id: string }
  | { type: 'report'; value: ReportTarget }
  | { type: 'filter'; value: boolean };

export const initialCommentsScreen = (filterChapter: boolean): CommentsScreenState => ({
  content: '', replyTo: null, sending: [], mine: [], expanded: {}, likes: {}, reportTarget: null, filterChapter,
});

const without = <T>(record: Record<string, T>, key: string) => {
  const next = { ...record };
  delete next[key];
  return next;
};

export function commentsScreenReducer(state: CommentsScreenState, action: CommentsScreenAction): CommentsScreenState {
  switch (action.type) {
    case 'content': return { ...state, content: action.value };
    case 'reply': return {
      ...state,
      replyTo: action.value,
      content: draftForReply(state.content, state.replyTo, action.value, action.mention),
    };
    case 'send': return { ...state, ...sendStarted(state, action.comment), content: '' };
    case 'sent': return { ...state, ...sendSettled(state, action.id) };
    case 'sendFailed': {
      const { draft, ...rest } = sendFailed(state, state.content, action);
      return { ...state, ...rest, content: draft };
    }
    case 'toggle': return {
      ...state,
      expanded: state.expanded[action.rootId] ? without(state.expanded, action.rootId) : { ...state.expanded, [action.rootId]: true },
    };
    case 'expand': return state.expanded[action.rootId] ? state : { ...state, expanded: { ...state.expanded, [action.rootId]: true } };
    case 'like': return {
      ...state,
      likes: { ...state.likes, [action.id]: nextLike(state.likes[action.id], action.base, !action.liked, action.liked) },
    };
    case 'likeFailed': return { ...state, likes: without(state.likes, action.id) };
    case 'report': return { ...state, reportTarget: action.value };
    case 'filter': return { ...state, filterChapter: action.value };
  }
}
