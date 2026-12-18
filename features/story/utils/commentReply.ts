import type { Comment } from '@/types';
import { threadOf } from './commentThreads';

/**
 * Yanıt hedefi: yazılacak `parentId` her zaman thread kökü. `name` şeritteki ad ("Yanıtlanan:
 * {{name}}": görünen ad, yoksa @kullanıcıadı); `mention` girdiye eklenen @etiketin kullanıcı adı.
 */
export type ReplyTarget = { rootId: string; commentId: string; name: string; mention?: string };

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
  const name = comment.user.displayName?.trim() || (handle ? `@${handle}` : '');
  const target = { rootId, commentId: comment.id, name };
  if (!comment.parentId || !handle || comment.userId === viewerId) return { value: target };
  return { value: { ...target, mention: handle }, mention: handle };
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
  return !next && previous?.mention && draft.trim() === `@${previous.mention}` ? '' : draft;
}
