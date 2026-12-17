import type { ReportQueueItem } from '@/features/feed/types';

export type QueueTarget = { kind: 'post' | 'question' | 'premiere_message'; id: string };

/** Öğenin karar hedefi; kartı kalmamışsa (silinmiş gönderi/soru) null. Eski sunucu `kind` göndermez. */
export function queueTarget(item: ReportQueueItem): QueueTarget | null {
  const kind = item.kind ?? 'post';
  const id = kind === 'post' ? item.post?.id : kind === 'question' ? item.question?.id : item.message?.id;
  return id ? { kind, id } : null;
}

/** Liste anahtarı ve iyimser silme kimliği: türler arasında çakışmaz. */
export const queueKey = (item: ReportQueueItem, fallback: string) => {
  const target = queueTarget(item);
  return target ? `${target.kind}:${target.id}` : `gone:${item.kind ?? 'post'}:${fallback}`;
};
