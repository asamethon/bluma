import iconsConfig from '@/assets/app-icons/icons.json';
import type { IconSeason } from './utils/season';

/**
 * Binary'deki alternatif ikonlar: TEK kaynak assets/app-icons/icons.json
 * (plugins/withAppIcons.js da aynı dosyayı okur). Her ikon bir koleksiyonda;
 * uzak config yalnız kendi koleksiyonunun listesinden seçebilir, binary'de
 * olmayan bir ad yok sayılır.
 */
const idsOf = (collection: string): readonly string[] =>
  iconsConfig.icons.filter(icon => icon.collection === collection).map(icon => icon.id);

/** Sezon ikonları: config/seasonalIcon yalnız bunlardan seçer, sezon sonu yalnız bunları döndürür. */
export const SEASON_ICON_IDS = idsOf('season');

/**
 * Kalıcı "Yıldızlar" koleksiyonu: sezona bağlı değil, sezon sonu dönüşü
 * uygulanmaz. Görünürlüğü config/appIcons → collections.stars.enabled.
 */
export const STAR_ICON_IDS = idsOf('stars');

/**
 * Kalıcı "Klasik" koleksiyonu: 4.0.0'dan önceki ana ikon. Uzak config'e bağlı
 * değil, seçicide her zaman görünür; sezon sonu dönüşü uygulanmaz.
 */
export const CLASSIC_ICON_IDS = idsOf('classic');

/**
 * Ana ikon (4.0.0'dan beri Karlı Çiçek). Native tarafta alternatif ikon yok
 * demek. icons.json `legacy` (eski karli-cicek alternatifi) da buna sayılır:
 * appIconService.readNative → normalizeIcon.
 */
export const DEFAULT_ICON = 'default';

/**
 * config/seasonalIcon okunamazsa geçerli sezon: 15 Aralık 2026 00:00 –
 * 7 Ocak 2027 00:00 (İstanbul), sezon ikonlarının hepsi sunulur.
 */
export const DEFAULT_SEASON: IconSeason = {
  enabled: true,
  startsAt: Date.UTC(2026, 11, 14, 21),
  endsAt: Date.UTC(2027, 0, 6, 21),
  season: '2026-yilbasi',
  icons: [...SEASON_ICON_IDS],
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
  collections: 'app-icon-collections',
  prompt: (season: string) => `app-icon-prompt-${season}`,
} as const;
