import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

/** Menü satırı: kare ikon karosu, başlık, isteğe bağlı alt satır. `danger` kırmızı (şikâyet, sil). */
export function SafetyRow({ icon, glyph, title, subtitle, danger, chevron, onPress }: {
  icon?: keyof typeof Ionicons.glyphMap; glyph?: string; title: string; subtitle?: string; danger?: boolean;
  chevron?: boolean; onPress: () => void;
}) {
  const { colors } = useTheme();
  const tone = danger ? colors.error : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, { opacity: pressed ? Motion.pressOpacity : 1 }]}
    >
      <View style={[styles.tile, { backgroundColor: danger ? alpha(colors.error, 0.1) : colors.surfaceVariant }]}>
        {glyph ? <Text variant="heading" color={tone}>{glyph}</Text> : <Ionicons name={icon} size={18} color={tone} />}
      </View>
      <View style={styles.text}>
        <Text variant="subheading" color={tone} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text variant="caption" tone="textSecondary" numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {chevron ? <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} /> : null}
    </Pressable>
  );
}

/** Grup ayracı: ikon kolonundan sonra başlayan hairline (tasarımdaki gibi). */
export function SafetyRule() {
  const { colors, borders } = useTheme();
  return <View style={[styles.rule, { backgroundColor: colors.border, height: borders.hair }]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: Spacing.screenX, paddingVertical: 10, minHeight: 56 },
  tile: { width: 36, height: 36, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  rule: { marginLeft: Spacing.screenX + 50, marginVertical: 4 },
});
