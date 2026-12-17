import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { buildProfileShareUrl } from '@/utils/deepLinks';
import { shortTimeAgo } from '@/utils/time';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import type { BoardPost } from '../../types';
import { Action, actionStyles } from './PostActions';
import { PostAvatar } from './PostHeader';

/** Pano gönderisi (A ▸ B). Etkileşim profil panosunda; burada sayılar ve panoya geçiş. */
export function BoardCard({ board }: { board: BoardPost }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const openBoard = () => router.push(`/user/${board.owner.id}`);
  const share = () => {
    const url = buildProfileShareUrl(board.owner.id);
    void Share.share({ message: t('feed.share.message', { name: board.author.displayName, url }) });
  };
  return (
    <View style={styles.root}>
      <PostAvatar user={board.author} eventType={null} />
      <Pressable
        style={styles.content}
        onPress={openBoard}
        accessibilityLabel={t('feed.boardTo', { author: board.author.displayName, owner: board.owner.displayName })}
      >
        <View style={styles.header}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>{board.author.displayName}</Text>
          <Ionicons name="caret-forward" size={12} color={colors.textSecondary} />
          <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>{board.owner.displayName}</Text>
          <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.meta}>
            {board.author.username ? `@${board.author.username} · ${shortTimeAgo(board.createdAt)}` : shortTimeAgo(board.createdAt)}
          </Text>
        </View>
        {board.content ? <Text variant="body" numberOfLines={6}>{board.content}</Text> : null}
        {board.image ? (
          <Image source={{ uri: board.image }} style={[styles.image, { backgroundColor: colors.surfaceVariant }]} contentFit="cover" />
        ) : null}
        {/* Pano etkileşimi profil panosunda: yanıt ve beğeni oraya götürür; pano yeniden paylaşılamaz. */}
        <View style={actionStyles.row}>
          <Action icon="chatbubble-outline" count={board.commentsCount} color={colors.textSecondary} label={t('feed.actions.reply')} onPress={openBoard} />
          <Action icon="repeat" color={colors.textLight} label={t('feed.actions.repost')} disabled />
          <Action icon="heart-outline" count={board.likesCount} color={colors.textSecondary} label={t('feed.actions.like')} onPress={openBoard} />
          <Action icon="share-outline" color={colors.textSecondary} label={t('feed.actions.share')} onPress={share} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg },
  content: { flex: 1, minWidth: 0, gap: 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { flexShrink: 1 },
  meta: { flexShrink: 2, fontSize: 13 },
  image: { aspectRatio: 4 / 3, borderRadius: Radius.lg, marginTop: Spacing.xs },
});
