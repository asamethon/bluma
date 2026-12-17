import type { SongPath } from '@/store/slices/preferencesSlice';

type Brand = 'appleMusic' | 'youtube' | 'spotify';

/**
 * Resmî marka simgeleri (karar §10-17; kaynaklar ve kurallar
 * docs/LICENSES-BRANDS.md). Dosyalar markaların kendi indirmelerinden; renk ve
 * oran değiştirilmedi, yalnız kare, saydam tuvalin ortasına (%60) yerleştirildi
 * ki çevresinde koruma boşluğu kalsın. Eşlenmeyen markada rozet çizilmez.
 */
const BRAND_IMAGES: Partial<Record<Brand, number>> = {
  appleMusic: require('@/assets/images/brands/apple-music.png'),
  youtube: require('@/assets/images/brands/youtube.png'),
  spotify: require('@/assets/images/brands/spotify.png'),
};

/** "Apple Music'te aç" da Apple Music simgesini kullanır. */
const PATH_BRAND: Record<SongPath, Brand> = {
  appleMusic: 'appleMusic',
  appleMusicLink: 'appleMusic',
  youtube: 'youtube',
  spotify: 'spotify',
};

/** Yolun resmî simgesi; yoksa undefined (rozet hiç çizilmez). */
export const brandBadgeImage = (path: SongPath) => BRAND_IMAGES[PATH_BRAND[path]];

/** Bu yolun resmî rozet görseli eşlenmiş mi (yoksa rozet hiç çizilmez). */
export const hasBrandBadge = (path: SongPath) => brandBadgeImage(path) != null;
