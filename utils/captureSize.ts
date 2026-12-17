import { PixelRatio, Platform } from 'react-native';

/**
 * react-native-view-shot'a verilecek boyut: iOS width/height'ı NOKTA sayıp
 * ekran ölçeğiyle çarpar (3x cihazda 1080 → 3240 piksel), Android'de
 * doğrudan pikseldir. İstenen piksel boyutunu her iki platformda da verir.
 */
export function captureSize(size: { width: number; height: number }) {
  const scale = Platform.OS === 'ios' ? PixelRatio.get() : 1;
  return { width: size.width / scale, height: size.height / scale };
}
