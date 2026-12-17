import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

/** "7. bölümdesin. Sonrasına ait 9 teori örtülü. · Okumaya dön" */
export function TheoryBanner({ storyId, reached, veiled }: { storyId: string; reached: number; veiled: number }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  if (veiled === 0) return null;
  const read = () => router.push(`/story/${storyId}?chapter=${Math.max(0, reached - 1)}` as never);

  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceVariant }]}>
      <Ionicons name="book-outline" size={18} color={colors.textSecondary} />
      <Text variant="label" tone="textSecondary" style={styles.text}>
        {reached > 0
          ? t('feed.theories.veiled', { number: reached, count: veiled })
          : t('feed.theories.veiledNew', { count: veiled })}
      </Text>
      <Text variant="bodyStrong" color={colors.primaryDark} onPress={read} accessibilityRole="button" suppressHighlighting>
        {t(reached > 0 ? 'feed.theories.backToReading' : 'feed.theories.startReading')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginHorizontal: Spacing.screenX,
    marginBottom: Spacing.xs, paddingHorizontal: Spacing.md, paddingVertical: 10, borderRadius: Radius.md,
  },
  text: { flex: 1 },
});
