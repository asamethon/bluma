import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { rememberHour } from '../utils/scheduleChoice';
import { MIN_SCHEDULE_LEAD_MS } from '../utils/scheduledDraft';

/**
 * Planla sekmesinin cihazda kalan iki ayarı: yazarın son saat seçimleri (çip
 * sırası, docs/V4-FAZ4-PLANI.md §6/2) ve en erken yayın payı.
 */

const KEY = 'bluma.schedule.hours.v1';

export async function loadHourHistory(): Promise<number[]> {
  try {
    const raw = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    return Array.isArray(raw) ? raw.filter((item): item is number => Number.isInteger(item)) : [];
  } catch {
    return [];
  }
}

/** Seçilen saat geçmişe yazılır (yalnız tam saat seçimleri; fire-and-forget). */
export function saveHourChoice(history: number[], hour: number): number[] {
  const next = rememberHour(history, hour);
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

/**
 * En erken yayın payı: uygulamada 15 dk; yalnız geliştirme ve preview
 * kanalında uçtan uca deneme için 90 sn (kural 1 dk'ya izin veriyor; "+2 dk"
 * deneme çipi bununla çalışır). Production kanalında her zaman 15 dk.
 */
export const TEST_SCHEDULE_LEAD_MS = 2 * 60_000;
export const scheduleMinLeadMs = () => (isInternalBuild ? 90_000 : MIN_SCHEDULE_LEAD_MS);
export const scheduleTestChip = () => isInternalBuild;
