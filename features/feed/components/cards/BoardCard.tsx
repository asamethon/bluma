import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { formatCount } from '@/utils/format';
import { shortTimeAgo } from '@/utils/time';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BoardPost } from '../../types';
import { PostAvatar } from './PostHeader';

/** Pano gönderisi (A ▸ B). Etkileşim profil panosunda; burada sayılar ve panoya geçiş. */
export function BoardCard({ board }: { board: BoardPost }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View style={styles.root}>
      <PostAvatar user={board.author} eventType={null} />
      <Pressable
        style={styles.content}
        onPress={() => router.push(`/user/${board.owner.id}`)}
        accessibilityLabel={t('feed.boardTo', { author: board.author.displayName, owner: board.owner.displayName })}
      >
        <View style={styles.header}>
          <Text variant="label" numberOfLines={1} style={styles.name}>{board.author.displayName}</Text>
          <Ionicons name="caret-forward" size={11} color={colors.textLight} />
          <Text variant="label" numberOfLines={1} style={styles.name}>{board.owner.displayName}</Text>
          <Text variant="caption" tone="textLight">{`· ${shortTimeAgo(board.createdAt)}`}</Text>
        </View>
        {board.content ? <Text variant="body" numberOfLines={6}>{board.content}</Text> : null}
        {board.image ? (
          <Image source={{ uri: board.image }} style={[styles.image, { backgroundColor: colors.surfaceVariant }]} contentFit="cover" />
        ) : null}
        <View style={styles.counts}>
          <Ionicons name="chatbubble-outline" size={17} color={colors.textSecondary} />
          <Text variant="caption" tone="textSecondary">{formatCount(board.commentsCount)}</Text>
          <Ionicons name="heart-outline" size={17} color={colors.textSecondary} style={styles.gap} />
          <Text variant="caption" tone="textSecondary">{formatCount(board.likesCount)}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg },
  content: { flex: 1, minWidth: 0, gap: Spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { flexShrink: 1 },
  image: { aspectRatio: 4 / 3, borderRadius: Radius.lg, marginTop: Spacing.xs },
  counts: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 44 },
  gap: { marginLeft: Spacing.lg },
});
