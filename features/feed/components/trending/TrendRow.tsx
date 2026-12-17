import { Text } from '@/components/ui';
import { CategoryMeta, Motion, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TrendingTag } from '../../types';

/** TrendRow: sıra, #etiket, "Gizem · 214 gönderi", ok. */
export const TrendRow = memo(function TrendRow({ item, rank }: { item: TrendingTag; rank: number }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const category = item.category && CategoryMeta[item.category] ? t(CategoryMeta[item.category].label) : null;
  const meta = [category, t('feed.trending.posts', { count: item.totalPosts })].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={() => router.push(`/tag/${encodeURIComponent(item.tag)}`)}
      accessibilityRole="link"
      style={({ pressed }) => [
        styles.root,
        { borderBottomColor: colors.divider, borderBottomWidth: borders.hair, opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      <Text variant="bodyStrong" tone="textSecondary" style={styles.rank}>{rank}</Text>
      <View style={styles.text}>
        <Text variant="subheading" style={styles.tag} numberOfLines={1}>#{item.tag}</Text>
        <Text variant="body" tone="textSecondary" numberOfLines={1}>{meta}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, paddingHorizontal: Spacing.screenX, paddingVertical: 12 },
  rank: { width: 14, fontSize: 16 },
  text: { flex: 1, minWidth: 0 },
  tag: { fontSize: 17 },
});
