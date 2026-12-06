import { toMillis } from '@/utils/time';
import type { WrappedConfigDoc } from '../types';

/** 20 Aralık 2026 00:00 – 16 Ocak 2027 00:00 (İstanbul). Config belgesi yoksa geçerli pencere. */
export const DEFAULT_STARTS_AT = Date.UTC(2026, 11, 19, 21);
export const DEFAULT_ENDS_AT = Date.UTC(2027, 0, 15, 21);

export interface WrappedWindow {
  enabled: boolean;
  startsAt: number;
  endsAt: number;
}

/**
 * config/wrapped'i güvenli pencereye çevirir. Tarihler ISO metin ya da konsoldan
 * girilmiş Timestamp olabilir; okunamayan tarih varsayılana düşer.
 */
export function parseWrappedConfig(data?: Record<string, unknown> | null): WrappedWindow {
  if (!data) return { enabled: true, startsAt: DEFAULT_STARTS_AT, endsAt: DEFAULT_ENDS_AT };
  return {
    enabled: data.enabled === true,
    startsAt: toMillis(data.startsAt as WrappedConfigDoc['startsAt']) || DEFAULT_STARTS_AT,
    endsAt: toMillis(data.endsAt as WrappedConfigDoc['endsAt']) || DEFAULT_ENDS_AT,
  };
}

/** Bayrak açık ve [startsAt, endsAt) içindeyse görünür. */
export function isWrappedVisible(window: WrappedWindow, now: number): boolean {
  return window.enabled && now >= window.startsAt && now < window.endsAt;
}
