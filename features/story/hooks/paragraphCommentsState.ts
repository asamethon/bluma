import type { Comment, User } from '@/types';
import type { ParagraphSort } from '../utils/paragraphComments';

/** Beğeni dokunuşu sunucudan dönene kadar: istenen durum ve dokunuştaki sayı. */
type PendingLike = { liked: boolean; base: number };

export type ParagraphCommentsState = {
  sort: ParagraphSort;
  comments: Comment[] | null;
  failed: boolean;
  users: Record<string, User>;
  liked: Record<string, true>;
  pending: Record<string, PendingLike>;
  replyTo: Comment | null;
  draft: string;
  submitting: boolean;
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
  | { type: 'reply'; value: Comment | null }
  | { type: 'draft'; value: string }
  | { type: 'submitting'; value: boolean }
  | { type: 'sent' };

export const initialParagraphComments: ParagraphCommentsState = {
  sort: 'popular', comments: null, failed: false, users: {}, liked: {}, pending: {},
  replyTo: null, draft: '', submitting: false,
};

/** Sunucudan gelen sayı dokunuştakinden farklıysa yazım ulaşmıştır: bekleyen kayıt düşer. */
function settle(pending: Record<string, PendingLike>, comments: Comment[]) {
  const next = { ...pending };
  for (const comment of comments) {
    const entry = next[comment.id];
    if (entry && (comment.likesCount || 0) !== entry.base) delete next[comment.id];
  }
  return next;
}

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
      return { ...state, liked, pending: { ...state.pending, [action.id]: { liked: action.liked, base: action.base } } };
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
    case 'reply': return { ...state, replyTo: action.value };
    case 'draft': return { ...state, draft: action.value };
    case 'submitting': return { ...state, submitting: action.value };
    case 'sent': return { ...state, draft: '', replyTo: null };
  }
}

/** Ekranda görünen beğeni sayısı: bekleyen dokunuş varsa ona göre ±1. */
export function displayedLikes(state: ParagraphCommentsState, comment: Comment) {
  const entry = state.pending[comment.id];
  const count = comment.likesCount || 0;
  if (!entry || count !== entry.base) return count;
  return Math.max(0, entry.base + (entry.liked ? 1 : -1));
}
