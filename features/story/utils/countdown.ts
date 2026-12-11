/**
 * Geri sayımın saf mantığı (CountdownCard, docs/V4-FAZ3-PLANI.md §6). Kalan süre
 * SUNUCU saatiyle hesaplanır (cihaz saati yanlış olabilir); yayın saati okuyanın
 * YEREL saatinde gösterilir. Bileşen hesap yapmaz.
 */

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export type CountdownUnit = 'day' | 'hour' | 'minute' | 'second';
export type CountdownPart = { value: string; unit: CountdownUnit };

/**
 * Kalan süre üç parça: bir günden uzunsa gün · sa · dk, kısaysa sa · dk · sn.
 * İlk parça dolgusuz, ötekiler iki haneli (tasarım: "2 gün 04 sa 31 dk").
 */
export function countdownParts(remainingMs: number): CountdownPart[] {
  const left = Math.max(0, remainingMs);
  const pad = (value: number) => String(value).padStart(2, '0');
  if (left >= DAY) {
    return [
      { value: String(Math.floor(left / DAY)), unit: 'day' },
      { value: pad(Math.floor((left % DAY) / HOUR)), unit: 'hour' },
      { value: pad(Math.floor((left % HOUR) / MINUTE)), unit: 'minute' },
    ];
  }
  return [
    { value: String(Math.floor(left / HOUR)), unit: 'hour' },
    { value: pad(Math.floor((left % HOUR) / MINUTE)), unit: 'minute' },
    { value: pad(Math.floor((left % MINUTE) / SECOND)), unit: 'second' },
  ];
}

/**
 * Hikâye sayfası bandının kısa kalan süresi (NextChapterBanner): en çok iki
 * birim, dolgusuz ("2 gün 4 sa", "4 sa 31 dk", "31 dk"). Bir dakikadan az
 * kalınca "1 dk"; süre dolduysa boş.
 */
export function compactRemaining(remainingMs: number): CountdownPart[] {
  if (remainingMs <= 0) return [];
  const part = (value: number, unit: CountdownUnit): CountdownPart[] => (value > 0 ? [{ value: String(value), unit }] : []);
  const days = Math.floor(remainingMs / DAY);
  const hours = Math.floor((remainingMs % DAY) / HOUR);
  const minutes = Math.floor((remainingMs % HOUR) / MINUTE);
  if (days > 0) return [...part(days, 'day'), ...part(hours, 'hour')];
  if (hours > 0) return [...part(hours, 'hour'), ...part(minutes, 'minute')];
  return part(Math.max(1, minutes), 'minute');
}

/** Sayacın yenilenme aralığı: saniye gösterilirken 1 sn, yoksa dakikanın başına kadar. */
export function countdownTickMs(remainingMs: number): number {
  if (remainingMs <= 0) return 0;
  if (remainingMs < DAY) return SECOND;
  return Math.max(SECOND, remainingMs % MINUTE || MINUTE);
}

export type PublishDay = 'today' | 'tomorrow' | 'weekday' | 'date';

/**
 * Yayın anının yerel saatteki etiketi: "Bugün 21:00", "Yarın 21:00", altı gün
 * içindeyse "Cuma 21:00", daha uzaksa "18 Ara 21:00". `now` sunucu zamanı;
 * gün karşılaştırması cihazın yerel takvimiyle.
 */
export function publishLabelParts(publishAt: number, now: number, language: string): {
  day: PublishDay;
  dayText: string;
  time: string;
} {
  const date = new Date(publishAt);
  const startOf = (at: number) => {
    const local = new Date(at);
    return new Date(local.getFullYear(), local.getMonth(), local.getDate()).getTime();
  };
  // DST günlerinde gün 23/25 saat olabilir: yuvarlama farkı düzeltir.
  const days = Math.round((startOf(publishAt) - startOf(now)) / DAY);
  const time = date.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });
  if (days <= 0) return { day: 'today', dayText: '', time };
  if (days === 1) return { day: 'tomorrow', dayText: '', time };
  const capital = (value: string) => value.charAt(0).toLocaleUpperCase(language) + value.slice(1);
  if (days < 7) return { day: 'weekday', dayText: capital(date.toLocaleDateString(language, { weekday: 'long' })), time };
  return { day: 'date', dayText: date.toLocaleDateString(language, { day: 'numeric', month: 'short' }), time };
}

/** Prömiyerin sohbet süresi (karar §10-19: 1 saat). */
export const PREMIERE_WINDOW_MS = HOUR;

/** Prömiyer sohbeti açık mı; açıksa kalan dakika (yukarı yuvarlanır). */
export function premiereMinutesLeft(startsAt: number | null, now: number): number | null {
  if (startsAt === null || now < startsAt) return null;
  const left = startsAt + PREMIERE_WINDOW_MS - now;
  return left > 0 ? Math.ceil(left / MINUTE) : null;
}
