import type { Comment, User } from '@/types';
import { nextLike, settleLikes as settle, shownLikes, type PendingLike } from '../utils/commentLikes';
import { draftForReply, type ReplyTarget } from '../utils/commentReply';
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
  submitting: boolean;
  /** Açılmış thread'ler (kök kimliği). */
  expanded: Record<string, true>;
  /** Okurun bu oturumda yazdığı yanıtlar: katlı thread'de de görünür kalır. */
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
  | { type: 'submitting'; value: boolean }
  | { type: 'sent'; id: string };

export const initialParagraphComments: ParagraphCommentsState = {
  sort: 'popular', comments: null, failed: false, users: {}, liked: {}, pending: {},
  replyTo: null, draft: '', submitting: false, expanded: {}, mine: [],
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
    case 'submitting': return { ...state, submitting: action.value };
    case 'sent': return { ...state, draft: '', replyTo: null, mine: [...state.mine, action.id] };
  }
}

/** Ekranda görünen beğeni sayısı: bekleyen dokunuş varsa ona göre ±1. */
export function displayedLikes(state: ParagraphCommentsState, comment: Comment) {
  return shownLikes(comment.likesCount, state.pending[comment.id]);
}
