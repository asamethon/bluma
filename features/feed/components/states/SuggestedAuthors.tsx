import { Avatar, Text } from '@/components/ui';
import { categoryColor, Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useFollow } from '@/features/social/hooks/useFollow';
import { formatCount } from '@/utils/format';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { memo } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import type { AuthorSuggestion } from '../../utils/authorSuggestions';
import { avatarTint } from '../../utils/feedFormat';

/** Satırdaki takip düğmesi: dolu "Takip et", takipteyken çizgili "✓ Takiptesin". */
function AuthorFollow({ userId }: { userId: string }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const follow = useFollow(userId, undefined, { source: 'feed_empty' });
  const muted = follow.isFollowing || follow.isRequested;
  const label = follow.isFollowing ? t('feed.authors.following') : follow.isRequested ? t('social.requested') : t('feed.authors.follow');
  const fg = muted ? colors.text : colors.onPrimary;
  return (
    <Pressable
      onPress={follow.toggle}
      disabled={follow.busy}
      hitSlop={6}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.follow,
        muted
          ? { backgroundColor: colors.surface, borderWidth: borders.thin, borderColor: colors.borderStrong }
          : { backgroundColor: colors.primary },
        { opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      {follow.busy ? <ActivityIndicator size="small" color={fg} /> : (
        <>
          {follow.isFollowing ? <Ionicons name="checkmark" size={16} color={fg} /> : null}
          <Text variant="bodyStrong" color={fg}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Yalnız gerçek sayaçlar: yoksa tür tek başına kalır. */
const statsOf = (author: AuthorSuggestion, t: TFunction) => [
  author.storiesCount ? t('feed.authors.stories', { count: author.storiesCount }) : null,
  author.followersCount ? t('feed.authors.followers', { count: author.followersCount, formatted: formatCount(author.followersCount) }) : null,
].filter(Boolean).map(part => ` · ${part}`).join('');

const AuthorRow = memo(function AuthorRow({ author }: { author: AuthorSuggestion }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = author;
  return (
    <View style={[styles.row, { borderBottomColor: colors.border, borderBottomWidth: borders.hair }]}>
      <Pressable onPress={() => router.push(`/user/${user.id}`)} style={styles.who} accessibilityRole="link">
        <Avatar uri={user.profileImage} name={user.displayName} size={44} tint={avatarTint(user.id)} />
        <View style={styles.copy}>
          <Text variant="body" numberOfLines={1}>
            <Text variant="bodyStrong">{user.displayName}</Text>
            {user.username ? <Text variant="label" tone="textSecondary">{`  @${user.username}`}</Text> : null}
          </Text>
          <Text variant="caption" tone="textSecondary" numberOfLines={1}>
            <Text variant="caption" color={categoryColor(author.category, colors.primary)} style={styles.genre}>
              {t(`genres.${author.category}`, author.category)}
            </Text>
            {statsOf(author, t)}
          </Text>
        </View>
      </Pressable>
      <AuthorFollow userId={user.id} />
    </View>
  );
});

/** Boş Takip'in altında: zevke uygun yazarlar ve keşfe kaçış. */
export function SuggestedAuthors({ authors }: { authors: AuthorSuggestion[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View>
      <Text variant="overline" tone="textSecondary" style={styles.heading}>{t('feed.authors.title')}</Text>
      {authors.map(author => <AuthorRow key={author.user.id} author={author} />)}
      <Pressable onPress={() => router.push('/find')} accessibilityRole="link" style={styles.more}>
        <Text variant="bodyStrong" tone="primaryDark">{t('feed.authors.more')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: Spacing.screenX, marginBottom: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: 11 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  genre: { fontWeight: '600' },
  follow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minWidth: 76, height: 36, paddingHorizontal: 14, borderRadius: Radius.md,
  },
  more: { paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.lg },
});
