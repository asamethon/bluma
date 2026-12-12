import { MAX_SCHEDULE_LEAD_MS } from './scheduledDraft';

/**
 * PublishSheet › Planla'nın saf mantığı (docs/V4-FAZ4-PLANI.md §6/2): gün
 * çipleri (Bugün · Yarın · sonraki 3 gün), akşam saat çipleri (yazarın son
 * seçimleri önde), varsayılan seçim, kalan süre. Çipler cihazın YEREL
 * takvimiyle; kayıt UTC milisaniye. Bileşen hesap yapmaz.
 */

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** Akşam saatleri (19-22). */
export const SCHEDULE_HOURS = [19, 20, 21, 22] as const;
/** Bugün, yarın ve sonraki üç gün. */
export const SCHEDULE_DAY_COUNT = 5;
/** Saat sıralamasında hatırlanan en çok seçim. */
export const HOUR_HISTORY_MAX = 10;

/** `at` anının yerel gün başı. */
export function localDayStart(at: number): number {
  const date = new Date(at);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Gün çiplerinin yerel gün başları (DST'de gün 23/25 saat olabildiği için takvimle ilerler). */
export function scheduleDays(now: number, count = SCHEDULE_DAY_COUNT): number[] {
  const date = new Date(now);
  return Array.from({ length: count }, (_, offset) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset).getTime());
}

/** O günün yerel `hour:minute` anı. */
export function atLocalTime(dayStart: number, hour: number, minute = 0): number {
  const date = new Date(dayStart);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute).getTime();
}

/** Seçimin gününü değiştirir, saati korur. */
export function withDay(publishAt: number, dayStart: number): number {
  const date = new Date(publishAt);
  return atLocalTime(dayStart, date.getHours(), date.getMinutes());
}

/** Seçimin saatini değiştirir (dakika sıfırlanır), günü korur. */
export function withHour(publishAt: number, hour: number): number {
  return atLocalTime(localDayStart(publishAt), hour);
}

export const sameLocalDay = (a: number, b: number) => localDayStart(a) === localDayStart(b);

/** Saat çipinin seçili sayılması: aynı saat ve tam saat başı. */
export function isHourSelected(publishAt: number, hour: number): boolean {
  const date = new Date(publishAt);
  return date.getHours() === hour && date.getMinutes() === 0;
}

/**
 * Saat çiplerinin sırası: yazarın son seçimlerinde en sık geçen önde; eşitlikte
 * daha yakın zamanda seçilen, o da yoksa doğal sıra. Listede olmayan saat yok sayılır.
 */
export function orderedHours(history: number[]): number[] {
  const score = (hour: number) => history.filter(item => item === hour).length;
  const recency = (hour: number) => {
    const index = history.indexOf(hour);
    return index < 0 ? Number.MAX_SAFE_INTEGER : index;
  };
  return [...SCHEDULE_HOURS].sort((a, b) => score(b) - score(a) || recency(a) - recency(b) || a - b);
}

/** Yeni seçim geçmişin başına; en çok `HOUR_HISTORY_MAX`. */
export function rememberHour(history: number[], hour: number): number[] {
  return [hour, ...history].slice(0, HOUR_HISTORY_MAX);
}

/** Zaman planlama penceresinde mi (en erken `minLead`, en geç 30 gün). */
export function inWindow(publishAt: number, now: number, minLead: number): boolean {
  return publishAt >= now + minLead && publishAt <= now + MAX_SCHEDULE_LEAD_MS;
}

/** Varsayılan: sıralı saatlerden ilki, bugün geçtiyse ilk uygun gün; hiçbiri olmazsa null. */
export function defaultPublishAt(now: number, hours: number[], minLead: number): number | null {
  for (const day of scheduleDays(now)) {
    for (const hour of hours) {
      const at = atLocalTime(day, hour);
      if (inWindow(at, now, minLead)) return at;
    }
  }
  return null;
}

/**
 * "2 gün 4 saat" / "4 saat 31 dk" / "31 dk": en çok iki birim, sıfır birim
 * yazılmaz; dakika yukarı yuvarlanır (15 dk alt sınırı "14 dk" görünmesin).
 */
export function leadParts(remainingMs: number): { unit: 'day' | 'hour' | 'minute'; count: number }[] {
  const minutesTotal = Math.max(1, Math.ceil(remainingMs / MINUTE_MS));
  const days = Math.floor(minutesTotal / (24 * 60));
  const hours = Math.floor((minutesTotal % (24 * 60)) / 60);
  const minutes = minutesTotal % 60;
  const parts: { unit: 'day' | 'hour' | 'minute'; count: number }[] = [];
  if (days > 0) {
    parts.push({ unit: 'day', count: days });
    if (hours > 0) parts.push({ unit: 'hour', count: hours });
    return parts;
  }
  if (hours > 0) parts.push({ unit: 'hour', count: hours });
  if (minutes > 0) parts.push({ unit: 'minute', count: minutes });
  return parts;
}

/** Analitik: `lead_hours` yuvarlanmış. */
export const leadHours = (publishAt: number, now: number) => Math.max(0, Math.round((publishAt - now) / HOUR_MS));

const UNIT_SUFFIX: Record<number, string> = {
  0: 'da', 1: 'de', 2: 'de', 3: 'te', 4: 'te', 5: 'te', 6: 'da', 7: 'de', 8: 'de', 9: 'da',
};
const TENS_SUFFIX: Record<number, string> = { 1: 'da', 2: 'de', 3: 'da', 4: 'ta', 5: 'de' };

/**
 * Türkçe bulunma eki, saatin okunuşuna göre: 21:00 "yirmi bir" → 'de',
 * 19:00 "on dokuz" → 'da', 21:30 "otuz" → 'da', 00:00 "sıfır" → 'da'.
 * Okunan son sayı dakika (sıfır değilse) ya da saattir.
 */
export function trTimeSuffix(hour: number, minute: number): string {
  const spoken = minute > 0 ? minute : hour;
  const units = spoken % 10;
  if (units > 0 || spoken === 0) return UNIT_SUFFIX[units];
  return TENS_SUFFIX[Math.floor(spoken / 10)] ?? 'da';
}
