import { IMAGE_SERVER_URL } from '@/constants/config';
import type { ReaderMood } from '@/types';
import type { Ionicons } from '@expo/vector-icons';

/** Ses panelindeki sıra (tasarım: Yağmur, Şömine, Kafe, Gece, Deniz). */
export const AMBIENCE_SOUNDS: readonly ReaderMood[] = ['rain', 'fireplace', 'cafe', 'night', 'sea'];

export const AMBIENCE_ICONS: Record<ReaderMood, keyof typeof Ionicons.glyphMap> = {
  rain: 'rainy-outline',
  fireplace: 'flame-outline',
  cafe: 'cafe-outline',
  night: 'moon-outline',
  sea: 'water-outline',
};

/**
 * VPS'teki dosyalar (`/i/sounds/`, docs/V4-FAZ3-PLANI.md §7). Adlar sürümlü:
 * ses değişince yeni ad yazılır, eski önbellek kendiliğinden devre dışı kalır.
 * Samet dosyaları yükleyene kadar BOŞ: hepsi uygulama içindeki yer tutucuyu
 * çalar (`assets/sounds/ambience-test.m4a`) ve sunucuya istek gitmez.
 * Yüklenince örn. `rain: 'rain-v1.m4a'` eklenir (OTA).
 */
export const AMBIENCE_FILES: Partial<Record<ReaderMood, string>> = {};

export function ambienceRemoteUrl(sound: ReaderMood, files = AMBIENCE_FILES, base = IMAGE_SERVER_URL): string | null {
  const name = files[sound];
  return name && base ? `${base}/i/sounds/${name}` : null;
}

