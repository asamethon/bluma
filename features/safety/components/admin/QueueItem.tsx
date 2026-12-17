import { Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import type { ReportQueueItem } from '@/features/feed/types';
import { shortTimeAgo } from '@/utils/time';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { moderationQueue } from '../../services/moderationQueue';
import { queueTarget } from '../../utils/queueTarget';
import { QueueSubject } from './QueueSubject';

/** Kuyruk satırı: kaç şikâyet, sebepler, şikâyet edilen şey (gönderi · soru · sohbet), notlar, karar. */
export const QueueItem = memo(function QueueItem({ item }: { item: ReportQueueItem }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const target = queueTarget(item);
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
      <QueueSubject item={item} />
      {notes.map(e => (
        <Text key={`${e.reporterId}-${e.createdAt}`} variant="body" tone="textSecondary" style={styles.note}>“{e.note}”</Text>
      ))}
      {target ? (
        <View style={styles.actions}>
          <Button label={t('safety.queue.dismiss')} variant="outline" size="sm" onPress={() => void moderationQueue.resolve(target, 'dismiss')} />
          <Button label={t('safety.queue.remove')} variant="danger" size="sm" onPress={() => void moderationQueue.resolve(target, 'remove')} />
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
  note: { fontStyle: 'italic' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.sm, marginTop: Spacing.xs },
});
