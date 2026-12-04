import i18n from '@/i18n';

/**
 * Firestore Timestamp, Date, sayı ya da metin → milisaniye (bilinmiyorsa 0).
 *
 * Hikâye akışı, sıralama ve sayfalama aynı dönüşümü kullanıyor; ayrı
 * kopyalarda tutulduğunda biri `toMillis()` metodunu, biri `toDate()`
 * metodunu desteklemiyordu.
 */
export function toMillis(value: unknown): number {
  if (!value) return 0;
  const stamp = value as { toMillis?: () => number; toDate?: () => Date };
  if (typeof stamp.toMillis === 'function') return stamp.toMillis();
  if (typeof stamp.toDate === 'function') return stamp.toDate().getTime();
  const parsed = new Date(value as string | number | Date).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Kısa göreli zaman ("şimdi", "25 dk", "3 sa", "2 g", "1 hf"): bildirimler ve Akış. */
export function shortTimeAgo(value: unknown, now = Date.now()): string {
  const then = toMillis(value);
  if (!then) return '';
  const minutes = Math.floor((now - then) / 60000);
  if (minutes < 1) return i18n.t('time.now');
  if (minutes < 60) return i18n.t('time.minutesShort', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return i18n.t('time.hoursShort', { count: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return i18n.t('time.daysShort', { count: days });
  return i18n.t('time.weeksShort', { count: Math.floor(days / 7) });
}
