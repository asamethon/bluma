/** Kart öğelerinin sırayla belirmesi (saf; animasyon: components/content/motion). */

/** Bir kartın bütün öğe girişi bu süreyi geçmez. */
const ENTER_TOTAL_MS = 600;
const STEP_MIN = 60;
const STEP_MAX = 90;
const DURATION_MIN = 240;
const DURATION_MAX = 360;

/**
 * Öğeler arası gecikme ve tek öğe süresi: (n-1)·adım + süre ≤ 600 ms
 * (7 öğeye kadar; tasarımdaki en kalabalık kart 7 blok).
 */
export function staggerTiming(count: number) {
  const gaps = Math.max(1, count - 1);
  const step = Math.max(STEP_MIN, Math.min(STEP_MAX, Math.floor((ENTER_TOTAL_MS - DURATION_MAX + 80) / gaps)));
  const duration = Math.max(DURATION_MIN, Math.min(DURATION_MAX, ENTER_TOTAL_MS - step * (count - 1)));
  return { step, duration };
}
