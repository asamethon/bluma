import { Fonts } from '@/constants/theme';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CARD_PALETTES } from '../palette';
import type { CardBackground, CardFormat } from '../types';
import { cardFont } from '../utils/lineHeight';
import { upper } from '../utils/upper';
import { CardBloom } from './CardBloom';
import { CARD_BASE_WIDTH, CardContext } from './cardContext';

type Props = {
  background: CardBackground;
  /** Sağ üstteki tür etiketi ("Yeni hikâye", "Dönüm noktası"...). */
  tag: string;
  /** Alttaki çağrı ("Bluma'da oku"). */
  cta: string;
  format?: CardFormat;
  children: ReactNode;
};

/**
 * Kart ailesinin tek iskeleti (#56, karar 6): çiçek + "bluma" üstte, tür
 * etiketi sağda, ince iç çerçeve, ortada içerik, altta çağrı. Gradyan ve süs
 * yok; derinlik iç çerçeve çizgisiyle. Genişliği ne olursa olsun oranlar
 * aynı kalır (ölçek 300'lük panoya göre), böylece önizleme ile dışa aktarılan
 * 1080 × 1920 görsel birebir aynıdır.
 */
export function ShareCard9x16({ background, tag, cta, format = 'story', children }: Props) {
  const [width, setWidth] = useState(0);
  const palette = CARD_PALETTES[background];
  const scale = width / CARD_BASE_WIDTH;
  const compact = format === 'post';
  const styles = useMemo(() => createStyles(scale || 1, compact), [scale, compact]);
  const context = useMemo(() => ({ px: (value: number) => value * (scale || 1), palette, format }), [scale, palette, format]);

  return (
    <View
      collapsable={false}
      style={[styles.canvas, { backgroundColor: palette.bg }]}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
    >
      {scale > 0 ? (
        <CardContext.Provider value={context}>
          <View style={[styles.frame, { borderColor: palette.line }]} />
          <View style={styles.header}>
            <View style={styles.brand}>
              <CardBloom size={context.px(17.8)} />
              <Text style={[styles.brandText, { color: palette.ink }]}>bluma</Text>
            </View>
            <Text style={[styles.tag, { color: palette.tag, borderColor: palette.line }]} numberOfLines={1}>{upper(tag)}</Text>
          </View>
          <View style={styles.body}>{children}</View>
          <View style={styles.footer}>
            <View style={[styles.cta, { backgroundColor: palette.ctaBg }]}>
              <Text style={[styles.ctaText, { color: palette.ctaInk }]} numberOfLines={1}>{cta}</Text>
            </View>
          </View>
        </CardContext.Provider>
      ) : null}
    </View>
  );
}

function createStyles(scale: number, compact: boolean) {
  const px = (value: number) => value * scale;
  return StyleSheet.create({
    canvas: { width: '100%', aspectRatio: compact ? 4 / 5 : 9 / 16 },
    frame: { position: 'absolute', top: px(11), left: px(11), right: px(11), bottom: px(11), borderWidth: Math.max(1, px(1)), borderRadius: px(9) },
    header: {
      position: 'absolute', top: px(24), left: px(24), right: px(24),
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    },
    brand: { flexDirection: 'row', alignItems: 'center', gap: px(6) },
    brandText: { fontFamily: Fonts.sansExtraBold, ...cardFont(px, 14.4, 'sans') },
    tag: {
      fontFamily: Fonts.sansBold, ...cardFont(px, 8.3, 'sans'), letterSpacing: px(1),
      borderWidth: Math.max(1, px(1)), borderRadius: px(4),
      paddingHorizontal: px(6), paddingVertical: px(2), maxWidth: '60%',
    },
    body: {
      position: 'absolute', left: px(24), right: px(24), top: px(compact ? 54 : 64), bottom: px(compact ? 60 : 73),
      alignItems: 'center', justifyContent: 'center',
    },
    footer: { position: 'absolute', left: 0, right: 0, bottom: px(compact ? 22 : 29), alignItems: 'center' },
    // Sabit yükseklik yok: hap, metnin satırı + dikey boşlukla (29 taban) büyür.
    cta: { minHeight: px(29), paddingHorizontal: px(13), paddingVertical: px(7), borderRadius: px(999), justifyContent: 'center' },
    ctaText: { fontFamily: Fonts.sansBold, ...cardFont(px, 10.6, 'sans') },
  });
}
