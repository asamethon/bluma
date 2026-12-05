import { Text } from '@/components/ui';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import { formatCount } from '@/utils/format';
import { buildProfileShareUrl, buildStoryShareUrl } from '@/utils/deepLinks';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { feedActions } from '../../services/feedActions';

type IconName = keyof typeof Ionicons.glyphMap;

export function Action({ icon, count, color, label, onPress, disabled }: {
  icon: IconName; count?: number; color: string; label: string; onPress?: () => void; disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={disabled ? { disabled } : undefined}
      accessibilityLabel={count ? t('feed.actions.count', { label, count }) : label}
      style={({ pressed }) => [actionStyles.action, { opacity: pressed ? Motion.pressOpacity : 1 }]}
    >
      <Ionicons name={icon} size={19} color={color} />
      {count ? <Text variant="caption" color={color}>{formatCount(count)}</Text> : null}
    </Pressable>
  );
}

/** Dört aksiyon: yanıtla, yeniden paylaş, beğen, paylaş. Sayılar ve durum store'dan, ince seçiciyle. */
export const PostActions = memo(function PostActions({ postId }: { postId: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { requireAuth } = useGuestGate();
  const isGuest = useAppSelector(s => s.auth.isGuest);
  const counts = useAppSelector(s => s.feed.posts[postId]?.counts);
  const liked = useAppSelector(s => !!s.feed.posts[postId]?.viewer.liked);
  const reposted = useAppSelector(s => !!s.feed.posts[postId]?.viewer.reposted);
  const canReply = useAppSelector(s => !!s.feed.posts[postId]?.canReply);
  const router = useRouter();
  if (!counts) return null;

  const reply = () => {
    if (isGuest) requireAuth('feed');
    else router.push(`/post/compose?replyTo=${postId}`);
  };

  const react = (kind: 'like' | 'repost') => {
    if (isGuest) requireAuth('feed');
    else feedActions.toggleReaction(postId, kind);
  };
  const share = () => {
    const post = feedActions.peek(postId);
    if (!post) return;
    const url = post.story ? buildStoryShareUrl(post.story.id) : buildProfileShareUrl(post.author.id);
    void Share.share({ message: t('feed.share.message', { name: post.author.displayName, url }) });
  };

  return (
    <View style={actionStyles.row}>
      <Action
        icon="chatbubble-outline"
        count={counts.replies}
        color={colors.textSecondary}
        label={t('feed.actions.reply')}
        onPress={reply}
        disabled={!isGuest && !canReply}
      />
      <Action
        icon="repeat"
        count={counts.reposts + counts.quotes}
        color={reposted ? colors.success : colors.textSecondary}
        label={t(reposted ? 'feed.actions.undoRepost' : 'feed.actions.repost')}
        onPress={() => react('repost')}
      />
      <Action
        icon={liked ? 'heart' : 'heart-outline'}
        count={counts.likes}
        color={liked ? colors.bloom : colors.textSecondary}
        label={t(liked ? 'feed.actions.unlike' : 'feed.actions.like')}
        onPress={() => react('like')}
      />
      <Action icon="share-outline" color={colors.textSecondary} label={t('feed.actions.share')} onPress={share} />
    </View>
  );
});

export const actionStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.xs, marginLeft: -Spacing.sm },
  action: { minWidth: 44, height: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: Spacing.sm },
});
