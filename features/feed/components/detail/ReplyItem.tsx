import { Avatar, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import { shortTimeAgo } from '@/utils/time';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { feedActions } from '../../services/feedActions';
import { avatarTint } from '../../utils/feedFormat';
import { Action } from '../cards/PostActions';
import { PostAttachments } from '../cards/PostAttachments';
import { PostBody } from '../cards/PostBody';
import { SpoilerGate } from '../spoiler/SpoilerGate';

/** Tek yanıt: avatar, "Ad [Yazar] · 1 sa", metin, beğeni + Yanıtla. */
export const ReplyItem = memo(function ReplyItem({ postId, storyAuthorId, nested }: {
  postId: string; storyAuthorId: string | null; nested?: boolean;
}) {
  const post = useAppSelector(s => s.feed.posts[postId]);
  const isGuest = useAppSelector(s => s.auth.isGuest);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { requireAuth } = useGuestGate();
  const router = useRouter();
  if (!post) return null;
  const { author } = post;
  const guard = (run: () => void) => (isGuest ? requireAuth('feed') : run());

  return (
    <View style={[styles.root, nested && styles.nested]}>
      <Pressable onPress={() => router.push(`/user/${author.id}`)} accessibilityRole="link" accessibilityLabel={author.displayName}>
        <Avatar uri={author.profileImage ?? undefined} name={author.displayName} size={nested ? 28 : 36} tint={avatarTint(author.id)} />
      </Pressable>
      <View style={styles.content}>
        <View style={styles.head}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>{author.displayName}</Text>
          {storyAuthorId && author.id === storyAuthorId ? (
            <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
              <Text variant="labelSm" color={colors.primary}>{t('feed.detail.authorBadge')}</Text>
            </View>
          ) : null}
          <Text variant="caption" tone="textSecondary">{`· ${shortTimeAgo(post.createdAt)}`}</Text>
        </View>
        <SpoilerGate postId={post.id}>
          {post.body ? <PostBody body={post.body} mentions={post.mentions} /> : null}
          {post.media ? <PostAttachments post={post} /> : null}
        </SpoilerGate>
        <View style={styles.actions}>
          <Action
            icon={post.viewer.liked ? 'heart' : 'heart-outline'}
            count={post.counts.likes}
            color={post.viewer.liked ? colors.bloom : colors.textSecondary}
            label={t(post.viewer.liked ? 'feed.actions.unlike' : 'feed.actions.like')}
            onPress={() => guard(() => feedActions.toggleReaction(post.id, 'like'))}
          />
          {post.canReply || isGuest ? (
            <Pressable onPress={() => guard(() => router.push(`/post/compose?replyTo=${post.id}`))} hitSlop={8} accessibilityRole="button">
              <Text variant="label" tone="textSecondary">{t('feed.actions.reply')}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: Spacing.md, paddingTop: Spacing.md },
  nested: { gap: Spacing.sm + 2 },
  content: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  name: { flexShrink: 1 },
  badge: { paddingHorizontal: 7, height: 22, borderRadius: Radius.xs, justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginLeft: -Spacing.sm, marginVertical: -6 },
});
