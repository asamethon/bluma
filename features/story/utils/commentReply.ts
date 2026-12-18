import type { Comment } from '@/types';
import { threadOf } from './commentThreads';

/** Yanıt hedefi: yazılacak `parentId` her zaman thread kökü; `name` şeritte görünen ad. */
export type ReplyTarget = { rootId: string; commentId: string; name: string };

/**
 * "Yanıtla"ya basılan yorumun hedefi (genel liste ve paragraf sayfası ortak). Yanıta yanıt
 * aynı thread'e yazılır; başkasının yanıtına yazılıyorsa kime yazıldığı @etiketle belli olur.
 */
export function replyTargetOf(
  roots: readonly Comment[],
  comment: Comment,
  viewerId: string | undefined,
): { value: ReplyTarget; mention?: string } {
  const rootId = comment.parentId ? (threadOf(roots, comment.id)?.id ?? comment.parentId) : comment.id;
  const handle = comment.user.username;
  const value = { rootId, commentId: comment.id, name: handle ? `@${handle}` : comment.user.displayName };
  const mention = comment.parentId && handle && comment.userId !== viewerId;
  return mention ? { value, mention: handle } : { value };
}

/**
 * Yanıt hedefi değişince girdi: yeni @etiket başa gelir (önceki etiketin yerine, okurun
 * yazdığı kalır); yanıt iptalinde girdide yalnız otomatik @etiket kaldıysa o da gider.
 */
export function draftForReply(
  draft: string,
  previous: ReplyTarget | null,
  next: ReplyTarget | null,
  mention?: string,
): string {
  if (mention) return `@${mention} ${draft.replace(/^@[\w.]+\s*/, '')}`;
  return !next && previous && draft.trim() === previous.name ? '' : draft;
}
