import { EmptyState, IconButton, Screen, Skeleton, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { moderationQueue } from '../../services/moderationQueue';
import { UndoToast } from '../UndoToast';
import { QueueItem } from './QueueItem';

/** Moderasyon kuyruğu (/admin/reports). Sunucu admin claim'i olmayana 403 döner; ekran boş kalır. */
export default function ReportQueueScreen() {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const queue = useAppSelector(s => s.safety.queue);
  useEffect(() => {
    void moderationQueue.load('refresh');
  }, []);
  const loading = queue.status === 'loading';

  return (
    <Screen edges={['top']} style={styles.root}>
      <View style={[styles.bar, { borderBottomColor: colors.divider, borderBottomWidth: borders.hair }]}>
        <IconButton icon="arrow-back" size={44} variant="outline" onPress={() => router.back()} accessibilityLabel={t('common.back')} />
        <View style={styles.titles}>
          <Text variant="heading" accessibilityRole="header">{t('safety.queue.title')}</Text>
          <Text variant="body" tone="textSecondary">{t('safety.queue.subtitle')}</Text>
        </View>
      </View>
      <FlatList
        data={queue.items}
        keyExtractor={(item, i) => item.post?.id ?? `gone-${i}`}
        renderItem={({ item }) => <QueueItem item={item} />}
        onEndReached={() => void moderationQueue.load('more')}
        refreshControl={<RefreshControl refreshing={loading && queue.items.length > 0} onRefresh={() => void moderationQueue.load('refresh')} />}
        ListEmptyComponent={loading || queue.status === 'idle' ? <Skeleton height={120} style={styles.skeleton} /> : (
          <EmptyState
            icon={queue.status === 'error' ? 'cloud-offline-outline' : 'shield-checkmark-outline'}
            title={t(queue.status === 'error' ? 'safety.queue.error' : 'safety.queue.empty')}
          />
        )}
      />
      <UndoToast clearance={16} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.sm },
  titles: { flex: 1, minWidth: 0 },
  skeleton: { margin: Spacing.screenX },
});
