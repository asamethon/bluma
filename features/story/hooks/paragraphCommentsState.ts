import type { Comment, User } from '@/types';
import { nextLike, settleLikes as settle, shownLikes, type PendingLike } from '../utils/commentLikes';
import { draftForReply, type ReplyTarget } from '../utils/commentReply';
import { sendFailed, sendSettled, sendStarted } from '../utils/commentSending';
import type { ParagraphSort } from '../utils/paragraphComments';

export type ParagraphCommentsState = {
  sort: ParagraphSort;
  comments: Comment[] | null;
  failed: boolean;
  users: Record<string, User>;
  liked: Record<string, true>;
  pending: Record<string, PendingLike>;
  replyTo: ReplyTarget | null;
  draft: string;
  /** Açılmış thread'ler (kök kimliği). */
  expanded: Record<string, true>;
  /** İyimser gönderimler ve okurun bu oturumda yazdıkları (ana ekranla aynı: `commentSending`). */
  sending: Comment[];
  mine: string[];
};

export type ParagraphCommentsAction =
  | { type: 'reset' }
  | { type: 'sort'; value: ParagraphSort }
  | { type: 'comments'; value: Comment[] }
  | { type: 'failed' }
  | { type: 'users'; value: User[] }
  | { type: 'liked'; value: string[] }
  | { type: 'like'; id: string; liked: boolean; base: number }
  | { type: 'likeFailed'; id: string }
  | { type: 'reply'; value: ReplyTarget | null; mention?: string }
  | { type: 'toggle'; rootId: string }
  | { type: 'draft'; value: string }
  | { type: 'send'; comment: Comment }
  | { type: 'sent'; id: string }
  | { type: 'sendFailed'; id: string; content: string; replyTo: ReplyTarget | null };

export const initialParagraphComments: ParagraphCommentsState = {
  sort: 'popular', comments: null, failed: false, users: {}, liked: {}, pending: {},
  replyTo: null, draft: '', expanded: {}, sending: [], mine: [],
};

export function paragraphCommentsReducer(
  state: ParagraphCommentsState,
  action: ParagraphCommentsAction,
): ParagraphCommentsState {
  switch (action.type) {
    case 'reset': return initialParagraphComments;
    case 'sort': return { ...state, sort: action.value, comments: null, failed: false };
    case 'comments': return { ...state, comments: action.value, failed: false, pending: settle(state.pending, action.value) };
    case 'failed': return { ...state, failed: true, comments: state.comments ?? [] };
    case 'users': {
      const users = { ...state.users };
      for (const user of action.value) users[user.id] = user;
      return { ...state, users };
    }
    case 'liked': {
      const liked = { ...state.liked };
      for (const id of action.value) liked[id] = true;
      return { ...state, liked };
    }
    case 'like': {
      const liked = { ...state.liked };
      if (action.liked) liked[action.id] = true;
      else delete liked[action.id];
      const entry = nextLike(state.pending[action.id], action.base, !action.liked, action.liked);
      return { ...state, liked, pending: { ...state.pending, [action.id]: entry } };
    }
    case 'likeFailed': {
      const entry = state.pending[action.id];
      if (!entry) return state;
      const liked = { ...state.liked };
      if (entry.liked) delete liked[action.id];
      else liked[action.id] = true;
      const pending = { ...state.pending };
      delete pending[action.id];
      return { ...state, liked, pending };
    }
    case 'reply': return {
      ...state,
      replyTo: action.value,
      draft: draftForReply(state.draft, state.replyTo, action.value, action.mention),
    };
    case 'toggle': {
      const expanded = { ...state.expanded };
      if (expanded[action.rootId]) delete expanded[action.rootId];
      else expanded[action.rootId] = true;
      return { ...state, expanded };
    }
    case 'draft': return { ...state, draft: action.value };
    case 'send': return { ...state, ...sendStarted(state, action.comment), draft: '' };
    case 'sent': return { ...state, ...sendSettled(state, action.id) };
    case 'sendFailed': return { ...state, ...sendFailed(state, state.draft, action) };
  }
}

/** Ekranda görünen beğeni sayısı: bekleyen dokunuş varsa ona göre ±1. */
export function displayedLikes(state: ParagraphCommentsState, comment: Comment) {
  return shownLikes(comment.likesCount, state.pending[comment.id]);
}
