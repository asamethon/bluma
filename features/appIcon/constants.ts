import iconsConfig from '@/assets/app-icons/icons.json';
import type { IconSeason } from './utils/season';

/**
 * Binary'deki alternatif ikonlar: TEK kaynak assets/app-icons/icons.json
 * (plugins/withAppIcons.js da aynı dosyayı okur). Uzak config yalnız bu
 * listeden seçebilir; binary'de olmayan bir ad yok sayılır.
 */
export const APP_ICON_IDS: readonly string[] = iconsConfig.icons.map(icon => icon.id);

export const DEFAULT_ICON = 'default';

/**
 * config/seasonalIcon okunamazsa geçerli kış sezonu: 15 Aralık 2026 00:00 –
 * 1 Mart 2027 00:00 (İstanbul; 28 Şubat dahil), üç ikon da sunulur.
 */
export const DEFAULT_SEASON: IconSeason = {
  enabled: true,
  startsAt: Date.UTC(2026, 11, 14, 21),
  endsAt: Date.UTC(2027, 1, 28, 21),
  season: 'kis-2026',
  icons: [...APP_ICON_IDS],
  testers: [],
};

/** Uzak config bu süreden yeniyse ağa gidilmez. */
export const CONFIG_TTL_MS = 12 * 60 * 60 * 1000;

/** Sezon bittikten sonra da bu kadar süre okunur (pencere uzatılırsa görülsün). */
export const READ_GRACE_MS = 30 * 24 * 60 * 60 * 1000;

/** Sezon sonu: şerit önce görünür, sistem uyarısı bu kadar sonra gelir. */
export const SEASON_END_DELAY_MS = 1500;

export const STORAGE_KEYS = {
  config: 'app-icon-config',
  prompt: (season: string) => `app-icon-prompt-${season}`,
} as const;
