import type { Comment } from '@/types';

/**
 * Silinmekte olan yorumları listeden çıkarır: iyimser silme. Silinen kökün thread'i,
 * silinen yanıtın da kendi soyu (eski derin zincirde ona verilmiş yanıtlar: özgün
 * `parentId` ile) birlikte gider — sunucu da soyu siler. Yanıtlar eskiden yeniye
 * dizili olduğu için ata her zaman çocuğundan önce görülür.
 * Dizi yerinde kalırsa aynı referans döner (memo'lu satırlar yeniden çizilmez).
 */
export function withoutDeleting<T extends Comment>(list: T[], deleting: Readonly<Record<string, true>>): T[] {
  if (!Object.keys(deleting).length) return list;
  return list
    .filter(comment => !deleting[comment.id])
    .map(comment => {
      if (!comment.replies?.length) return comment;
      const gone = new Set<string>();
      for (const reply of comment.replies) {
        if (deleting[reply.id] || (reply.parentId && gone.has(reply.parentId))) gone.add(reply.id);
      }
      return gone.size ? { ...comment, replies: comment.replies.filter(reply => !gone.has(reply.id)) } : comment;
    });
}
