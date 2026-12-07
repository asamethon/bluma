import { Text } from '@/components/ui';
import { Motion, Radius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';
import type { ReaderColors } from '../../types';

type Props = {
  colors: ReaderColors;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  /** outline: Büyüt / Kapat · accent: Devam et · soft: kapalı satırdaki Çal. */
  tone?: 'outline' | 'accent' | 'soft';
};

/** YouTube alanının düğmeleri: okuma paletini izler (uygulama temasını değil). */
export function AreaButton({ colors, label, icon, onPress, tone = 'outline' }: Props) {
  const palette = {
    outline: { bg: colors.background, fg: colors.text, border: colors.border },
    accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    soft: { bg: colors.accentSoft, fg: colors.onAccentSoft, border: colors.accentSoft },
  }[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        tone === 'outline' ? styles.outline : styles.solid,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      <Ionicons name={icon} size={15} color={palette.fg} />
      <Text variant="label" color={palette.fg}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: Radius.md, borderWidth: 1 },
  outline: { height: 40, paddingHorizontal: 10 },
  solid: { height: 36, paddingHorizontal: 14 },
});
