import type { CardSpec, MilestoneMetric } from '../types';

const METRICS: readonly MilestoneMetric[] = ['readers', 'followers', 'chapters'];

type MilestoneData = Record<string, unknown> | null | undefined;

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
const count = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined);

/**
 * `milestone` bildiriminin verisi (server/feed/lib/milestones.js) → kutlama kartı. Bildirim
 * yazarın kendisine gider: `userId` alıcıdır. Eksik/bozuk veride null (hedef bildirim listesi).
 */
export function milestoneSpecFromNotice(data: MilestoneData, userId: string | undefined): CardSpec | null {
  const metric = data?.metric as MilestoneMetric;
  const value = count(data?.value);
  if (!data || !userId || !METRICS.includes(metric) || !value) return null;
  const storyId = text(data.storyId);
  if (metric !== 'followers' && !storyId) return null;
  const days = typeof data.days === 'number' && data.days >= 0 ? Math.floor(data.days) : undefined;
  return {
    kind: 'milestone',
    metric,
    value,
    userId,
    author: text(data.authorName) ?? '',
    handle: text(data.handle),
    story: storyId ? { id: storyId, title: text(data.storyTitle) ?? '', coverImage: text(data.coverImage) } : undefined,
    days,
  };
}
