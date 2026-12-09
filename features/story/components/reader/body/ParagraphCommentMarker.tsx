import { Text } from '@/components/ui';
import { alpha } from '@/constants/theme';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReaderColors } from '../types';

/** Yoğun satır: bu sayıdan itibaren vurgu rengi. */
const BUSY = 20;
const label = (count: number) => (count > 99 ? '99+' : String(count));
/** Satır içi görünüm genişliği metinden önce bilinmeli (inline View ölçülmez). */
const pillWidth = (text: string) => 20 + (text.length - 1) * 7;
const GAP = 6;
/** İşaretin kapladığı yatay yer (boşluk dahil); satır dışı konumlamada taşmayı ölçmek için. */
export const markerSlotWidth = (count: number) => pillWidth(label(count)) + GAP;
/** İşaretin yüksekliği ve satır içi taban çizgisine göre aşağı itilişi. */
export const MARKER_HEIGHT = 20;
export const MARKER_DROP = 4;

type Props = {
  count: number;
  anchor: string;
  colors: ReaderColors;
  onPress: (anchor: string) => void;
};

/**
 * Satır sonu paragraf yorum sayacı (V4-BILESENLER #36): metnin içinde, yorumu
 * olan satırın son görsel satırının sonunda durur. Görsel 20 pt, dokunma
 * alanı 44×44 (hitSlop). Satır içi olduğu için sağ kenara dayanan satırda
 * metinle birlikte alt satıra geçer; metnin üstüne binmez.
 */
export const ParagraphCommentMarker = memo(function ParagraphCommentMarker({ count, anchor, colors, onPress }: Props) {
  const { t } = useTranslation();
  const text = label(count);
  const busy = count >= BUSY;
  const width = pillWidth(text);
  return (
    <View style={[styles.slot, { width: markerSlotWidth(count) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('reader.paragraphMarker', { count })}
        hitSlop={{ top: 12, bottom: 12, left: 12 - GAP / 2, right: 12 }}
        onPress={() => onPress(anchor)}
        style={({ pressed }) => [
          styles.pill,
          { width, backgroundColor: busy ? colors.accent : alpha(colors.text, 0.08), opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Text variant="labelSm" color={busy ? colors.onAccent : colors.textSecondary} style={styles.count}>
          {text}
        </Text>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  // Satır içi View taban çizgisine oturur; hafif aşağı itilerek x-yüksekliğine ortalanır.
  slot: { height: MARKER_HEIGHT, alignItems: 'flex-end', transform: [{ translateY: MARKER_DROP }] },
  pill: { height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 11, lineHeight: 14 },
});
