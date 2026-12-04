import { Avatar, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Post, UnavailablePost } from '../../types';
import { ChapterLinkRow } from './TheoryMeta';

/** Alıntılayarak paylaşımda iç kart. Bağlı bölümü ve teori işaretini taşır. */
export function QuotedPost({ post }: { post: Post | UnavailablePost }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const frame = [styles.root, { borderColor: colors.border, borderWidth: borders.hair }];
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
        <Avatar uri={post.author.profileImage ?? undefined} name={post.author.displayName} size={20} />
        <Text variant="label" numberOfLines={1} style={styles.name}>{post.author.displayName}</Text>
        {post.author.username ? (
          <Text variant="caption" tone="textLight" numberOfLines={1}>@{post.author.username}</Text>
        ) : null}
      </View>
      {post.body ? <Text variant="body" numberOfLines={3}>{post.body}</Text> : null}
      {post.chapterLink ? <ChapterLinkRow link={post.chapterLink} theory={post.theory} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1 },
});
