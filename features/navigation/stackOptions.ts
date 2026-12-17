import type { NativeStackNavigationOptions } from 'expo-router';

/**
 * Bütün Stack'lerin ortak ekran ayarı — TEK KAYNAK. Yeni Stack/_layout bunu
 * `screenOptions` olarak kullanır; ekran ekran gestureEnabled yazılmaz.
 *
 * Kaydırarak geri gitme her yerde KAPALI (Samet kararı, 17 Ara 2026): okuyucuda
 * metin seçerken, tutamaç sürüklerken ve yatay kaydırılan alanlarda yanlışlıkla
 * önceki sayfaya gidiliyordu. Kenardan kaydırma, tam ekran kaydırma ve modal /
 * sheet'i aşağı çekip kapatma birlikte kapanır. Başlıktaki geri düğmesi ve
 * Android donanım/sistem geri tuşu etkilenmez (gestureEnabled yalnız iOS'u
 * yönetir; Android geri tuşu useNavigationGuard + React Navigation'dan geçer).
 */
export const STACK_SCREEN_OPTIONS = {
  headerShown: false,
  gestureEnabled: false,
  fullScreenGestureEnabled: false,
} as const satisfies NativeStackNavigationOptions;
