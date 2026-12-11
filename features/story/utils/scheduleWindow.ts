/**
 * Planlı yayın penceresi (docs/V4-FAZ4-PLANI.md §3 ve karar §12-12): en erken
 * şimdi + 15 dk, en geç 30 gün. Sunucu kuralı 10 dk ister; 5 dk saat kayması payı.
 */
export const SCHEDULE_MIN_LEAD_MS = 15 * 60 * 1000;
export const SCHEDULE_MAX_AHEAD_MS = 30 * 24 * 60 * 60 * 1000;
/** Seçici dakikaları bu adımla gösterir (iOS `minuteInterval`). */
export const SCHEDULE_MINUTE_STEP = 5;

const STEP_MS = SCHEDULE_MINUTE_STEP * 60 * 1000;

export type ScheduleBounds = { min: Date; max: Date };

/** En erken an bir sonraki 5 dakikalık dilime yuvarlanır; saniye kalmaz. */
export function scheduleBounds(now: Date): ScheduleBounds {
  const earliest = Math.ceil((now.getTime() + SCHEDULE_MIN_LEAD_MS) / STEP_MS) * STEP_MS;
  const latest = Math.floor((now.getTime() + SCHEDULE_MAX_AHEAD_MS) / STEP_MS) * STEP_MS;
  return { min: new Date(earliest), max: new Date(latest) };
}

/** Seçilen anı pencereye sığdırır, saniyeleri atar. */
export function clampToScheduleWindow(date: Date, now: Date): Date {
  const { min, max } = scheduleBounds(now);
  const minute = Math.floor(date.getTime() / 60000) * 60000;
  return new Date(Math.min(Math.max(minute, min.getTime()), max.getTime()));
}

/** Android'de önce gün, sonra saat seçilir: gün kısmı ilkinden, saat ikinciden. */
export function combineDayAndTime(day: Date, time: Date): Date {
  const out = new Date(day);
  out.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return out;
}
