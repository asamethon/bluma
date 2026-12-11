import { Fonts } from '@/constants/theme';
import { StyleSheet } from 'react-native';
import type { CardPalette } from '../../palette';

/**
 * Varyantların ortak yazı ölçüleri (pano değerleri, 300 taban). Satır
 * yüksekliği/boyut oranı ≥ 1.1 büyük rakamlarda, metinlerde ≥ 1.3: özel
 * fontlarda Türkçe şapkalar kırpılmasın.
 */
export function cardType(px: (value: number) => number, palette: CardPalette) {
  return StyleSheet.create({
    eyebrow: {
      fontFamily: Fonts.sansBold, fontSize: px(8.9), lineHeight: px(12), letterSpacing: px(1.2),
      textTransform: 'uppercase', color: palette.eyebrow, textAlign: 'center',
    },
    hero: { fontFamily: Fonts.serif, color: palette.ink, textAlign: 'center' },
    headline: { fontFamily: Fonts.serif, fontSize: px(20), lineHeight: px(26), color: palette.ink, textAlign: 'center' },
    title: { fontFamily: Fonts.serif, color: palette.ink, textAlign: 'center' },
    caption: {
      fontFamily: Fonts.sansRegular, fontSize: px(11.1), lineHeight: px(15.5), color: palette.muted,
      textAlign: 'center', maxWidth: px(211),
    },
  });
}
