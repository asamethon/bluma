import type { SongPath } from '@/store/slices/preferencesSlice';
import type { ImageSource } from 'expo-image';

/**
 * Resmî marka rozetleri (karar §10-17). Samet dosyaları verince
 * `assets/images/brands/` altına konur ve burada eşlenir; eşlenmeyen yolda
 * rozet hiç çizilmez, yalnız metin kalır. Görselin kendisi kare (1:1) olmalı:
 * - appleMusic: Apple Music uygulama simgesi ya da "Listen on Apple Music" rozeti
 *   (Apple Music Identity Guidelines; yeniden renklendirilmez).
 * - youtube: YouTube simgesi (YouTube Brand Resources; kırmızı "play" logosu).
 * - spotify: Spotify simgesi (Spotify Design Guidelines; yeşil ya da siyah/beyaz).
 * Örnek: `appleMusic: require('@/assets/images/brands/apple-music.png')`.
 */
export const BRAND_BADGE_IMAGES: Partial<Record<SongPath, ImageSource | number>> = {};

/** Bu yolun resmî rozet görseli eşlenmiş mi (yoksa rozet hiç çizilmez). */
export const hasBrandBadge = (path: SongPath) => BRAND_BADGE_IMAGES[path] != null;
