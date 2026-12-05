import { IconButton, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { StyleSheet, View } from 'react-native';
import { safetyActions } from '../services/safetyActions';

/** Akış başlığı: kalın başlık + kapat; altında çok satırlı açıklama. */
export function FlowHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text variant="heading" style={styles.title}>{title}</Text>
        <IconButton icon="close" size={36} iconSize={20} glass={false} variant="sunk" color={colors.text} onPress={safetyActions.close} />
      </View>
      {subtitle ? <Text variant="body" tone="textSecondary">{subtitle}</Text> : null}
    </View>
  );
}

/** Adım noktaları: etkin adım uzun kapsül. */
export function StepDots({ step, total = 3 }: { step: number; total?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.dots} accessibilityLabel={`${step + 1}/${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.dot, i === step && styles.dotOn, { backgroundColor: i === step ? colors.primary : colors.border }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md, paddingBottom: Spacing.sm, gap: Spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  title: { flex: 1, fontSize: 20 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 5, height: 5, borderRadius: Radius.pill },
  dotOn: { width: 18 },
});
