import { Image } from 'react-native';

/**
 * Native splash'in görünümü (app.json → expo-splash-screen eklentisi). Örtü ve
 * expo-updates'in reload ekranı bununla BİREBİR aynı olmalı; eklenti ayarı
 * değişirse burası da değişir. Native splash'in koyu tema varyantı yok, bu yüzden
 * örtü de iki temada aynıdır.
 */
export const SPLASH_BACKGROUND = '#2A1B52';
export const SPLASH_MARK_SIZE = 132;
export const SPLASH_MARK = require('@/assets/images/splash-mark.png') as number;

/** reloadAsync sırasında expo-updates'in gösterdiği pencere: varsayılan beyaz + spinner yerine splash. */
export function splashReloadScreen() {
  const asset = Image.resolveAssetSource(SPLASH_MARK);
  return {
    backgroundColor: SPLASH_BACKGROUND,
    image: asset ? { url: asset.uri, width: SPLASH_MARK_SIZE, height: SPLASH_MARK_SIZE, scale: 1 } : undefined,
    imageResizeMode: 'contain' as const,
    spinner: { enabled: false },
    fade: false,
  };
}
