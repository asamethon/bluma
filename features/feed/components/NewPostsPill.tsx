import { Avatar, Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { FeedTab } from '../types';

/** "6 yeni gönderi" balonu (NewPostsPill): yalnız liste kaydırılmışken görünür. */
export function NewPostsPill({ tab, onPress }: { tab: FeedTab; onPress: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const value = useAppSelector(s => s.feed.newCounts[tab]);
  if (!value?.count) return null;
  const label = value.capped
    ? t('feed.newPostsCapped', { count: value.count })
    : t('feed.newPosts', { count: value.count });
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [styles.pill, { backgroundColor: colors.primary, opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <Ionicons name="arrow-up" size={14} color={colors.onPrimary} />
        {value.authors.length ? (
          <View style={styles.avatars}>
            {value.authors.slice(0, 3).map((author, index) => (
              <Avatar
                key={author.id}
                uri={author.profileImage ?? undefined}
                size={20}
                style={index ? styles.overlap : undefined}
              />
            ))}
          </View>
        ) : null}
        <Text variant="label" color={colors.onPrimary}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: Spacing.sm, left: 0, right: 0, alignItems: 'center', zIndex: 2 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, height: 36,
    paddingHorizontal: Spacing.md, borderRadius: Radius.pill,
  },
  avatars: { flexDirection: 'row' },
  overlap: { marginLeft: -6 },
});
