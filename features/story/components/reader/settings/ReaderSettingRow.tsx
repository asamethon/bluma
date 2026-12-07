import { Text } from '@/components/ui';
import { Motion, Spacing } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReaderColors } from '../types';

type Props = {
  colors: ReaderColors;
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  /** Sağdaki öğe (anahtar ya da değer + ok). */
  right?: React.ReactNode;
  divider?: boolean;
  onPress?: () => void;
  accessibilityState?: { selected?: boolean; expanded?: boolean };
};

/**
 * Okuma Ayarları satırı: `ListRow` dili (hairline ayraç, kart yok) ama renkler
 * okuma paletinden, çünkü sayfa sepya/siyah temada da açılır.
 */
export function ReaderSettingRow({ colors, icon, title, subtitle, right, divider = true, onPress, accessibilityState }: Props) {
  const content = (
    <View style={[styles.row, divider && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      {icon ? <Ionicons name={icon} size={20} color={colors.textSecondary} /> : null}
      <View style={styles.copy}>
        <Text variant="bodyStrong" color={colors.text} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text variant="caption" color={colors.textSecondary} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={accessibilityState}
      style={({ pressed }) => ({ opacity: pressed ? Motion.pressOpacity : 1 })}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 10, minHeight: 56 },
  copy: { flex: 1, minWidth: 0 },
});
