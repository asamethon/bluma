import { Fonts } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { cardFont } from '../utils/lineHeight';
import { useCard } from './cardContext';

type Props = {
  uri?: string;
  /** Tasarım ölçüsünde genişlik (300 taban); yükseklik 2:3. */
  width: number;
  /** Lansmanda kapağın köşesindeki bölüm sayısı. */
  chapters?: number;
};

/** Kart içindeki kitap kapağı: ince çerçeve, sırt gölgesi, kapak yoksa sade zemin. */
export function CardCover({ uri, width, chapters }: Props) {
  const { px, palette } = useCard();
  const w = px(width);
  const spine = px(width < 70 ? 4 : 5);
  return (
    <View style={[styles.root, { width: w, height: w * 1.5, borderRadius: px(8), borderColor: palette.line, backgroundColor: palette.coverBg }]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fallback]}>
          <Ionicons name="book-outline" size={w * 0.3} color={palette.muted} />
        </View>
      )}
      <View style={[styles.spine, { width: spine }]} />
      <View style={[styles.spineLight, { left: spine, width: Math.max(1, px(1)) }]} />
      {chapters ? (
        <View style={[styles.badge, { left: px(8), bottom: px(6), minHeight: px(20), paddingHorizontal: px(6), paddingVertical: px(2), borderRadius: px(6), gap: px(3) }]}>
          <Ionicons name="book-outline" size={px(11)} color="#FFFFFF" />
          <Text style={[styles.badgeText, cardFont(px, 11, 'sans')]}>{chapters}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth * 2 },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  spine: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: 'rgba(20,17,26,0.16)' },
  spineLight: { position: 'absolute', top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.16)' },
  badge: { position: 'absolute', flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(20,17,26,0.6)' },
  badgeText: { color: '#FFFFFF', fontFamily: Fonts.sansSemiBold },
});
