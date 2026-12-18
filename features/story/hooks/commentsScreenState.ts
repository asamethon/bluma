import type { Comment } from '@/types';
import { nextLike, type PendingLike } from '../utils/commentLikes';
import { draftForReply, type ReplyTarget } from '../utils/commentReply';

export type { ReplyTarget };
export type ReportTarget = { targetId: string; reportedUserId?: string } | null;

export type CommentsScreenState = {
  content: string;
  replyTo: ReplyTarget | null;
  /** İyimser gönderimler: sunucu onaylayana kadar listede "gönderiliyor". */
  sending: Comment[];
  /** Bu oturumda gönderilenler: katlı thread'de de görünür kalır. */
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
    case 'send': return {
      ...state,
      sending: [...state.sending, action.comment],
      mine: [...state.mine, action.comment.id],
      content: '',
      replyTo: null,
    };
    case 'sent': return { ...state, sending: state.sending.filter(item => item.id !== action.id) };
    // Gönderilemedi: satır kalkar, metin ve yanıt hedefi girdiye geri konur.
    case 'sendFailed': return {
      ...state,
      sending: state.sending.filter(item => item.id !== action.id),
      mine: state.mine.filter(id => id !== action.id),
      content: state.content.trim() ? state.content : action.content,
      replyTo: state.content.trim() ? state.replyTo : action.replyTo,
    };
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

/**
 * İyimser gönderimleri thread'lere katar: kök yorum en üste, yanıt thread'inin sonuna.
 * Dinleyici aynı kimliği getirdiyse (yerel yazım) bekleyen kopya eklenmez. Kökü listede
 * olmayan yanıt (süzülmüş thread) gösterilmez. Eklenecek yoksa aynı dizi döner.
 */
export function withSending(roots: Comment[], sending: readonly Comment[]): Comment[] {
  if (!sending.length) return roots;
  const present = new Set(roots.flatMap(root => [root.id, ...(root.replies ?? []).map(reply => reply.id)]));
  const fresh = sending.filter(item => !present.has(item.id));
  if (!fresh.length) return roots;
  const replies = new Map<string, Comment[]>();
  for (const item of fresh) {
    if (item.parentId) replies.set(item.parentId, [...(replies.get(item.parentId) ?? []), item]);
  }
  const top = fresh.filter(item => !item.parentId).reverse();
  return [
    ...top,
    ...roots.map(root => (replies.has(root.id) ? { ...root, replies: [...(root.replies ?? []), ...replies.get(root.id)!] } : root)),
  ];
}
