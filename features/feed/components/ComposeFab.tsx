import { Text } from '@/components/ui';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Sekme çubuğunun üstünde yüzen "+ Gönderi"; misafire üyelik kapısını açar. */
export function ComposeFab() {
  const { colors, shadows } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { requireAuth } = useGuestGate();
  const open = () => {
    if (requireAuth('feed')) router.push('/post/compose');
  };
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={t('feed.compose.title')}
      style={({ pressed }) => [
        styles.root,
        shadows.md,
        { bottom: bottom + 68, backgroundColor: colors.primary, opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      <Ionicons name="add" size={22} color={colors.onPrimary} />
      <Text variant="bodyStrong" color={colors.onPrimary}>{t('feed.compose.fab')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute', right: Spacing.screenX, height: 48, borderRadius: 999,
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 14, paddingRight: 18,
  },
});
