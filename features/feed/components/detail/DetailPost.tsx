import { Avatar, Divider, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { AskAuthorLink } from '@/features/questions/components/AskAuthorLink';
import { QuestionBlock } from '@/features/questions/components/QuestionBlock';
import { FollowButton } from '@/features/social/components/FollowButton';
import { PostMoreButton } from '@/features/safety/components/PostMoreButton';
import { useAppSelector } from '@/store/hooks';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { avatarTint, fullTimestamp, linkedStoryId } from '../../utils/feedFormat';
import { LoyalReaderBadge } from '@/features/loyal/components/LoyalReaderBadge';
import { PostActions } from '../cards/PostActions';
import { PostAttachments } from '../cards/PostAttachments';
import { PostBody } from '../cards/PostBody';
import { AuthorLikedMark, ChapterLinkRow } from '../cards/TheoryMeta';
import { SpoilerGate } from '../spoiler/SpoilerGate';
import { DetailStats } from './DetailStats';

/** Detayın başı: büyük künye + Takip et, tam metin, ekler, tarih, sayılar, aksiyonlar. */
export function DetailPost({ postId }: { postId: string }) {
  const post = useAppSelector(s => s.feed.posts[postId]);
  const { i18n } = useTranslation();
  const router = useRouter();
  if (!post) return null;
  const { author } = post;
  const storyAuthor = post.chapterLink?.storyAuthor ?? post.story?.author ?? null;

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Pressable onPress={() => router.push(`/user/${author.id}`)} accessibilityRole="link" style={styles.who}>
          <Avatar uri={author.profileImage ?? undefined} name={author.displayName} size={44} tint={avatarTint(author.id)} />
          <View style={styles.names}>
            <View style={styles.nameRow}>
              <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>{author.displayName}</Text>
              <LoyalReaderBadge storyId={linkedStoryId(post)} userId={author.id} />
            </View>
            {author.username ? <Text variant="caption" tone="textSecondary" numberOfLines={1}>@{author.username}</Text> : null}
          </View>
        </Pressable>
        <FollowButton userId={author.id} source="post_detail" />
        <PostMoreButton postId={post.id} />
      </View>
      {post.chapterLink ? <ChapterLinkRow link={post.chapterLink} theory={post.theory} /> : null}
      <SpoilerGate postId={post.id}>
        {post.question ? <QuestionBlock question={post.question} /> : null}
        {post.body ? <PostBody body={post.body} mentions={post.mentions} full /> : null}
        {post.question ? <AskAuthorLink author={post.author} /> : null}
        <PostAttachments post={post} />
        {post.theory && post.authorLiked ? <AuthorLikedMark author={storyAuthor} /> : null}
      </SpoilerGate>
      <Text variant="caption" tone="textSecondary" style={styles.time}>{fullTimestamp(post.createdAt, i18n.language)}</Text>
      <Divider style={styles.divider} />
      <DetailStats postId={post.id} counts={post.counts} />
      <PostActions postId={post.id} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.md },
  who: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  names: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, flexShrink: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: { marginTop: Spacing.md },
  divider: { marginTop: Spacing.md },
});
