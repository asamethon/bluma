import { BloomMark, Sheet, Text } from '@/components/ui';
import { Fonts, Spacing, alpha, useTheme } from '@/constants/theme';
import { StyleSheet, View } from 'react-native';
import type { Celebration } from '../types';
import { useCelebrationInk } from './CelebrationChip';

/**
 * Rozete dokununca açılan sayfa: bir bölüm açılışı gibi dizilir.
 * Künye (başlık) → rozetin büyük adı → süs çizgisi → not. Buton yok: sayfa
 * aşağı kaydırınca ya da dışına dokununca kapanır. Üst boşluk (tutamak dahil),
 * alt boşluk + güvenli alanla dengelenir: içerik dikeyde ortada durur.
 */
export function CelebrationSheet({ celebration, visible, onClose }: {
  celebration: Celebration;
  visible: boolean;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const ink = useCelebrationInk();
  const rule = alpha(colors.secondary, 0.45);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.body}>
        <View style={styles.head}>
          <Text variant="overline" tone="textSecondary" center>{celebration.title}</Text>
          <Text variant="title" color={ink} center style={styles.hero}>{celebration.label}</Text>
        </View>
        <View style={styles.ornament}>
          <View style={[styles.rule, { backgroundColor: rule }]} />
          <BloomMark size={18} color={colors.secondary} coreColor={colors.bloom} />
          <View style={[styles.rule, { backgroundColor: rule }]} />
        </View>
        <Text variant="bodyLg" center style={styles.note}>{celebration.note}</Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: {
    alignItems: 'center',
    gap: Spacing.lg,
    paddingTop: Spacing.xxxl + Spacing.sm,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xxl,
  },
  head: { alignItems: 'center', gap: Spacing.xs },
  hero: { fontFamily: Fonts.serifItalic, fontSize: 36, lineHeight: 46 },
  ornament: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  rule: { width: 56, height: StyleSheet.hairlineWidth },
  note: { fontFamily: Fonts.serifRegular },
});
