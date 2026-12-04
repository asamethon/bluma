import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/** Test ekranındaki bölüm kartı: başlık, durum satırları, düğmeler. */
export function TestSection({ title, children }: { title: string; children: ReactNode }) {
  const { colors, borders } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borders.hair }]}>
      <Text variant="overline" tone="textSecondary">{title}</Text>
      {children}
    </View>
  );
}

/** "Etiket: değer" satırı. */
export function StatusLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text variant="caption" tone="textSecondary">{label}</Text>
      <Text variant="label" style={styles.value}>{value}</Text>
    </View>
  );
}

export function ButtonRow({ children }: { children: ReactNode }) {
  return <View style={styles.buttons}>{children}</View>;
}

const styles = StyleSheet.create({
  root: { borderRadius: Radius.md, padding: Spacing.lg, gap: Spacing.sm },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  value: { flexShrink: 1, textAlign: 'right' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.xs },
});
