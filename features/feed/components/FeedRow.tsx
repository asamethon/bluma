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
          <View style={styles.repostIcon}>
            <Ionicons name="repeat" size={16} color={colors.textSecondary} />
          </View>
          <Text variant="label" tone="textSecondary" numberOfLines={1} style={styles.repostText}>
            {meta.others
              ? t('feed.repostedMany', { name: meta.by.displayName, count: meta.others })
              : t('feed.reposted', { name: meta.by.displayName })}
          </Text>
        </View>
      ) : null}
      {meta.type === 'board' ? <BoardCard board={meta.board} /> : <PostCard postId={meta.postId} />}
      <Divider style={styles.divider} />
    </View>
  );
});

const styles = StyleSheet.create({
  // Tasarımda ikon avatar sütununun sağına yaslı, metin içerik sütununda.
  repost: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md, marginBottom: -Spacing.sm,
  },
  repostIcon: { width: 40, alignItems: 'flex-end' },
  repostText: { flex: 1 },
  divider: { marginTop: Spacing.xs },
});
