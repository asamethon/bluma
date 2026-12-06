import { Avatar, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { shortTimeAgo } from '@/utils/time';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Post, UnavailablePost } from '../../types';
import { avatarTint } from '../../utils/feedFormat';
import { BodyText } from './BodyText';
import { ChapterLinkRow } from './TheoryMeta';

/** Alıntılayarak paylaşımda iç kart. Bağlı bölümü ve teori işaretini taşır. */
export function QuotedPost({ post }: { post: Post | UnavailablePost }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const frame = [styles.root, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borders.hair }];
  if ('unavailable' in post) {
    return (
      <View style={frame}>
        <Text variant="caption" tone="textSecondary">{t('feed.unavailable')}</Text>
      </View>
    );
  }
  return (
    <View style={frame}>
      <View style={styles.head}>
        <Avatar uri={post.author.profileImage ?? undefined} name={post.author.displayName} size={22} tint={avatarTint(post.author.id)} />
        <Text variant="label" numberOfLines={1} style={styles.name}>{post.author.displayName}</Text>
        <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.meta}>
          {[post.author.username ? `@${post.author.username}` : null, shortTimeAgo(post.createdAt)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {post.body ? <BodyText body={post.body} mentions={post.mentions} numberOfLines={2} style={styles.body} /> : null}
      {post.chapterLink ? <ChapterLinkRow link={post.chapterLink} theory={post.theory} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: Radius.md, padding: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  name: { flexShrink: 1, fontSize: 13, lineHeight: 18 },
  meta: { flexShrink: 1 },
  body: { marginTop: 6 },
});
