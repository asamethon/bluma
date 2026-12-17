import { IconButton, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Sadık Okurlar ve İstatistikler başlığı: geri, başlık, altında hikâye adı. */
export function LoyalHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  return (
    <View style={[styles.header, { paddingTop: top + Spacing.xs, borderBottomColor: colors.divider }]}>
      <IconButton icon="arrow-back" variant="outline" size={38} onPress={back} accessibilityLabel={t('common.back')} />
      <View style={styles.flex}>
        <Text variant="heading" numberOfLines={1} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text variant="caption" tone="textSecondary" numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
