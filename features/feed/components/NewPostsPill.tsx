import { Avatar, Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { FeedTab } from '../types';
import { avatarTint } from '../utils/feedFormat';

/** "6 yeni gönderi" balonu (NewPostsPill): yalnız liste kaydırılmışken görünür. */
export function NewPostsPill({ tab, onPress }: { tab: FeedTab; onPress: () => void }) {
  const { colors, shadows } = useTheme();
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
        style={({ pressed }) => [styles.pill, shadows.md, { backgroundColor: colors.primary, opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        {value.authors.length ? (
          <View style={styles.avatars}>
            {value.authors.slice(0, 3).map((author, index) => (
              <Avatar
                key={author.id}
                uri={author.profileImage ?? undefined}
                name={author.displayName}
                tint={avatarTint(author.id)}
                size={26}
                style={index ? styles.overlap : undefined}
              />
            ))}
          </View>
        ) : null}
        <Ionicons name="arrow-up" size={17} color={colors.onPrimary} style={styles.arrow} />
        <Text variant="bodyStrong" color={colors.onPrimary}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: Spacing.sm, left: 0, right: 0, alignItems: 'center', zIndex: 2 },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, height: 38,
    paddingLeft: 6, paddingRight: Spacing.lg, borderRadius: Radius.pill,
  },
  avatars: { flexDirection: 'row', marginRight: Spacing.xs },
  overlap: { marginLeft: -8 },
  arrow: { marginLeft: Spacing.xs },
});
