import { BloomMark, Text } from '@/components/ui';
import { Fonts, Radius, alpha, useTheme } from '@/constants/theme';
import { StyleSheet, View } from 'react-native';

// Altın dolgu üstündeki mürekkep (Badge'in gold/solid tonuyla aynı).
const INK_ON_GOLD = '#3A2A06';

/**
 * Kutlama rozetinin görünümü: iki parçalı "baskı etiketi". Solda altın dolgulu
 * işaret (ör. bölüm numarası), sağda serif italik ad. Sıradan durum rozetinden
 * bilerek ayrılır; işaret yoksa Bluma çiçeği durur.
 */
/** Altın metin rengi: açık temada okunur kalması için koyulaştırılmış ton. */
export function useCelebrationInk() {
  const { colors, scheme } = useTheme();
  return scheme === 'dark' ? colors.secondary : '#8A5F14';
}

export function CelebrationChip({ label, mark }: { label: string; mark?: string }) {
  const { colors } = useTheme();
  const ink = useCelebrationInk();
  return (
    <View style={[styles.chip, { borderColor: alpha(colors.secondary, 0.6) }]}>
      <View style={[styles.mark, { backgroundColor: colors.secondary }]}>
        {mark
          ? <Text variant="label" color={INK_ON_GOLD} style={styles.markText}>{mark}</Text>
          : <BloomMark size={13} color={INK_ON_GOLD} coreColor={colors.secondary} />}
      </View>
      <View style={[styles.name, { backgroundColor: alpha(colors.secondary, 0.14) }]}>
        <Text variant="label" color={ink} numberOfLines={1} style={styles.nameText}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    height: 24,
    borderRadius: Radius.xs,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  mark: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 7 },
  markText: { fontFamily: Fonts.serif, letterSpacing: 0 },
  name: { justifyContent: 'center', paddingHorizontal: 9 },
  nameText: { fontFamily: Fonts.serifItalic, letterSpacing: 0 },
});
