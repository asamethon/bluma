import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

/** "8 yeni mesaj" hapı (Akış NewPostsPill dili): kullanıcı yukarıdayken, listenin altında. */
export function NewMessagesPill({ count, onPress }: { count: number; onPress: () => void }) {
  const { colors, shadows } = useTheme();
  const { t } = useTranslation();
  if (count <= 0) return null;
  const label = t('premiere.room.newMessages', { count });
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [styles.pill, shadows.md, { backgroundColor: colors.primary, opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <Ionicons name="chevron-down" size={15} color={colors.onPrimary} />
        <Text variant="label" color={colors.onPrimary}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', bottom: Spacing.md, left: 0, right: 0, alignItems: 'center', zIndex: 2 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 34,
    paddingHorizontal: Spacing.lg, borderRadius: Radius.pill,
  },
});
