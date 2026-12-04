import { Divider, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { BoardCard } from './cards/BoardCard';
import { PostCard } from './cards/PostCard';

/** Liste satırı: öğe anahtarından kartı seçer. Yeniden paylaşımda üstte "X yeniden paylaştı". */
export const FeedRow = memo(function FeedRow({ itemKey }: { itemKey: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const meta = useAppSelector(s => s.feed.items[itemKey]);
  if (!meta) return null;
  return (
    <View>
      {meta.type === 'repost' ? (
        <View style={styles.repost}>
          <Ionicons name="repeat" size={14} color={colors.textSecondary} />
          <Text variant="caption" tone="textSecondary" numberOfLines={1}>
            {t('feed.reposted', { name: meta.by.displayName })}
          </Text>
        </View>
      ) : null}
      {meta.type === 'board' ? <BoardCard board={meta.board} /> : <PostCard postId={meta.postId} />}
      <Divider style={styles.divider} />
    </View>
  );
});

const styles = StyleSheet.create({
  repost: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingLeft: Spacing.screenX + 40 + Spacing.md, paddingRight: Spacing.screenX, paddingTop: Spacing.md, marginBottom: -Spacing.sm,
  },
  divider: { marginTop: Spacing.xs },
});
