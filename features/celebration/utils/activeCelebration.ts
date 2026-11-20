import { toMillis } from '@/utils/time';
import type { Celebration } from '../types';

/** Rozet yalnızca [startsAt, endsAt) aralığında görünür; eksik/bozuk veri gizlenir. */
export function activeCelebration(value: unknown, now: number = Date.now()): Celebration | null {
  if (!value || typeof value !== 'object') return null;
  const c = value as Partial<Celebration>;
  if (typeof c.label !== 'string' || !c.label.trim()) return null;
  if (typeof c.note !== 'string' || typeof c.title !== 'string') return null;
  const start = toMillis(c.startsAt);
  const end = toMillis(c.endsAt);
  if (!start || !end || now < start || now >= end) return null;
  if (c.posterUrl !== undefined && !/^https:\/\//.test(String(c.posterUrl))) return { ...(c as Celebration), posterUrl: undefined };
  return c as Celebration;
}
