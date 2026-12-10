import type { Comment } from '@/types';

/**
 * Silinmekte olan yorumları (ve yanıtlarını) listeden çıkarır: iyimser silme.
 * Dizi yerinde kalırsa aynı referans döner (memo'lu satırlar yeniden çizilmez).
 */
export function withoutDeleting<T extends Comment>(list: T[], deleting: Readonly<Record<string, true>>): T[] {
  if (!Object.keys(deleting).length) return list;
  return list
    .filter(comment => !deleting[comment.id])
    .map(comment => (comment.replies?.some(reply => deleting[reply.id])
      ? { ...comment, replies: comment.replies.filter(reply => !deleting[reply.id]) }
      : comment));
}
