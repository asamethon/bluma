import type { Comment } from '@/types';
import type { ReplyTarget } from './commentReply';

/**
 * İyimser gönderim (genel liste ve paragraf sayfası ortak): yorum kimliği önceden alınır,
 * satır "gönderiliyor" olarak hemen görünür; hatada kalkar, metin ve yanıt hedefi girdiye döner.
 */
export type SendState = {
  /** Sunucu onaylayana kadar listede "gönderiliyor" görünen yorumlar. */
  sending: Comment[];
  /** Bu oturumda gönderilenler: katlı thread'de de görünür kalır. */
  mine: string[];
  replyTo: ReplyTarget | null;
};

export const sendStarted = (state: SendState, comment: Comment): SendState => ({
  sending: [...state.sending, comment],
  mine: [...state.mine, comment.id],
  replyTo: null,
});

export const sendSettled = (state: SendState, id: string): Pick<SendState, 'sending'> => ({
  sending: state.sending.filter(item => item.id !== id),
});

/** Gönderilemedi: satır kalkar; okur bu arada yeni bir şey yazmadıysa metin ve hedef geri gelir. */
export function sendFailed(
  state: SendState,
  draft: string,
  failed: { id: string; content: string; replyTo: ReplyTarget | null },
): SendState & { draft: string } {
  const typing = !!draft.trim();
  return {
    sending: state.sending.filter(item => item.id !== failed.id),
    mine: state.mine.filter(id => id !== failed.id),
    replyTo: typing ? state.replyTo : failed.replyTo,
    draft: typing ? draft : failed.content,
  };
}

/** Listede henüz görünmeyen iyimser yorumun kendisi (sunucu saati gelene kadar yerel saat). */
export function pendingComment(fields: Omit<Comment, 'likesCount' | 'createdAt' | 'sending' | 'replies' | 'parentId'>, replyTo: ReplyTarget | null): Comment {
  return {
    ...fields, likesCount: 0, createdAt: new Date(), sending: true, replies: [],
    ...(replyTo ? { parentId: replyTo.rootId } : {}),
  } as Comment;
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
