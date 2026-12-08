import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Sezon sonu şeridi (iOS): ikon normale dönmeden hemen önce görünür; ardından
 * gelen sistem uyarısı bağlamsız kalmaz. Kök yerleşimde, her ekranın üstünde.
 */
export function SeasonEndNotice() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { top } = useSafeAreaInsets();
  const notice = useAppSelector(s => s.appIcon.notice);
  if (notice !== 'season-end') return null;

  return (
    <Animated.View entering={FadeIn} exiting={FadeOut} pointerEvents="none" style={[styles.wrap, { top: top + Spacing.sm }]}>
      <View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Text variant="bodyStrong">{t('appIcon.seasonEnd')}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: Spacing.screenX, right: Spacing.screenX },
  banner: {
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth,
  },
});
