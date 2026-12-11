import { Fonts } from '@/constants/theme';
import { StyleSheet } from 'react-native';
import type { CardPalette } from '../../palette';
import { cardFont } from '../../utils/lineHeight';

/**
 * Varyantların ortak yazı ölçüleri (pano değerleri, 300 taban). Satır
 * yükseklikleri `cardFont` ile: serif 1.4, büyük rakam 1.3, sans 1.3
 * (gerekçe utils/lineHeight.ts). `hero` ve `title` boyutu varyantta
 * `cardFont` ile verilir.
 */
export function cardType(px: (value: number) => number, palette: CardPalette) {
  return StyleSheet.create({
    eyebrow: {
      fontFamily: Fonts.sansBold, ...cardFont(px, 8.9, 'sans'), letterSpacing: px(1.2),
      color: palette.eyebrow, textAlign: 'center',
    },
    hero: { fontFamily: Fonts.serif, color: palette.ink, textAlign: 'center' },
    headline: { fontFamily: Fonts.serif, ...cardFont(px, 20, 'serif'), color: palette.ink, textAlign: 'center' },
    title: { fontFamily: Fonts.serif, color: palette.ink, textAlign: 'center' },
    caption: {
      fontFamily: Fonts.sansRegular, ...cardFont(px, 11.1, 'sans'), color: palette.muted,
      textAlign: 'center', maxWidth: px(211),
    },
  });
}
