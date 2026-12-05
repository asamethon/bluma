import { Avatar, Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import type { ReportQueueItem } from '@/features/feed/types';
import { avatarTint } from '@/features/feed/utils/feedFormat';
import { shortTimeAgo } from '@/utils/time';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { moderationQueue } from '../../services/moderationQueue';

/** Kuyruk satırı: kaç şikâyet, sebepler, gönderinin kendisi, notlar, karar düğmeleri. */
export const QueueItem = memo(function QueueItem({ item }: { item: ReportQueueItem }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const { post } = item;
  const notes = item.entries.filter(e => e.note);
  return (
    <View style={[styles.root, { borderBottomColor: colors.divider, borderBottomWidth: borders.hair }]}>
      <View style={styles.meta}>
        <Text variant="label" tone="error">{t('safety.queue.count', { count: Number(item.reports) })}</Text>
        <Text variant="caption" tone="textSecondary">{shortTimeAgo(item.lastAt)}</Text>
      </View>
      <View style={styles.reasons}>
        {item.reasons.map(reason => (
          <View key={reason} style={[styles.chip, { backgroundColor: colors.surfaceVariant }]}>
            <Text variant="caption" tone="textSecondary">{t(`safety.reasons.${reason}`)}</Text>
          </View>
        ))}
      </View>
      {post ? (
        <View style={[styles.post, { borderColor: colors.border }]}>
          <View style={styles.author}>
            <Avatar uri={post.author.profileImage ?? undefined} name={post.author.displayName} size={24} tint={avatarTint(post.author.id)} />
            <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>
              {post.author.displayName}{post.author.username ? ` @${post.author.username}` : ''}
            </Text>
          </View>
          <Text variant="body" numberOfLines={6}>{post.body || t('safety.queue.noText')}</Text>
        </View>
      ) : (
        <Text variant="body" tone="textSecondary">{t('safety.queue.postGone')}</Text>
      )}
      {notes.map(e => (
        <Text key={`${e.reporterId}-${e.createdAt}`} variant="body" tone="textSecondary" style={styles.note}>“{e.note}”</Text>
      ))}
      {post ? (
        <View style={styles.actions}>
          <Button label={t('safety.queue.dismiss')} variant="outline" size="sm" onPress={() => void moderationQueue.resolve(post.id, 'dismiss')} />
          <Button label={t('safety.queue.remove')} variant="danger" size="sm" onPress={() => void moderationQueue.resolve(post.id, 'remove')} />
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.lg, gap: Spacing.sm },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: Radius.sm, paddingHorizontal: 7, paddingVertical: 3 },
  post: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.xs },
  author: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  note: { fontStyle: 'italic' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.sm, marginTop: Spacing.xs },
});
