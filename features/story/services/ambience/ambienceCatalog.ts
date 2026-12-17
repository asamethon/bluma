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
 * ses değişince yeni ad yazılır (`rain-v2.m4a`), eski önbellek kendiliğinden
 * devre dışı kalır; sunucu da 1 yıl `immutable` önbellekle sunar. Kaynaklar ve
 * lisanslar: docs/LICENSES-AUDIO.md. Bu adlar OTA ile çıkmadan önce dosyalar
 * sunucuda olmalı: `release.cjs publish` bunu scripts/ota/check-ambience.cjs ile
 * denetler. Ad yoksa ya da indirme başarısızsa yer tutucu çalar.
 */
export const AMBIENCE_FILES: Partial<Record<ReaderMood, string>> = {
  rain: 'rain-v1.m4a',
  fireplace: 'fireplace-v1.m4a',
  cafe: 'cafe-v1.m4a',
  night: 'night-v1.m4a',
  sea: 'sea-v1.m4a',
};

export function ambienceRemoteUrl(sound: ReaderMood, files = AMBIENCE_FILES, base = IMAGE_SERVER_URL): string | null {
  const name = files[sound];
  return name && base ? `${base}/i/sounds/${name}` : null;
}

