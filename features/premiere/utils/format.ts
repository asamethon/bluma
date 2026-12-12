import type { TFunction } from 'i18next';
import type { RoomLabel } from '../types';

/** "21:14" — mesaj saati ve kapanış saati, cihaz dilinde. */
export function clock(iso: string, language: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });
}

/** Kalan dakika (yukarı yuvarlanır); süre dolduysa 0. */
export function minutesUntil(iso: string, now: number): number {
  const left = new Date(iso).getTime() - now;
  return left > 0 ? Math.ceil(left / 60_000) : 0;
}

/** Künye satırı: "Son Tren · 12. Bölüm: Üçüncü Durak" (eksik parça atlanır). */
export function roomSubtitle(label: RoomLabel, t: TFunction): string {
  const chapter = !label.chapterNumber ? null : label.chapterTitle
    ? t('feed.chapterTitle', { number: label.chapterNumber, title: label.chapterTitle })
    : t('feed.chapterNumber', { number: label.chapterNumber });
  return [label.storyTitle, chapter].filter(Boolean).join(' · ');
}
