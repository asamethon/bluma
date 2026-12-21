import { Button, EmptyState, Sheet, Skeleton, useSheetAction } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { useEngagers } from '../../hooks/useEngagers';
import type { Engager, EngagerKind } from '../../types';
import { EngagerRow } from './EngagerRow';

const keyOf = (item: Engager) => item.user.id;

function LoadingRows() {
  return (
    <View style={styles.skeletons}>
      {[0, 1, 2, 3].map(index => (
        <View key={index} style={styles.skeleton}>
          <Skeleton width={40} height={40} radius={20} />
          <View style={styles.skeletonText}>
            <Skeleton width="48%" height={14} />
            <Skeleton width="30%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Yazarın kendi gönderisinde: beğenenler ya da yeniden paylaşanlar (en yeni önce). */
export function EngagersSheet({ postId, kind, visible, onClose }: {
  postId: string; kind: EngagerKind; visible: boolean; onClose: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const list = useEngagers(postId, kind);
  // Profil, sayfa tamamen kapandıktan sonra açılır (Sheet kalıbı, docs/ARCHITECTURE.md).
  const after = useSheetAction(onClose);
  const { schedule } = after;
  const open = useCallback((userId: string) => schedule(() => router.push(`/user/${userId}`)), [router, schedule]);
  const renderItem = useCallback(({ item }: { item: Engager }) => <EngagerRow user={item.user} onOpen={open} />, [open]);
  const empty = list.items.length === 0;

  let body: React.ReactNode;
  if (empty && list.status === 'loading') body = <LoadingRows />;
  else if (empty && list.status === 'error') {
    body = (
      <View style={styles.state}>
        <EmptyState icon="cloud-offline-outline" title={t('feed.engagers.error')} compact />
        <Button label={t('common.retry')} variant="outline" size="sm" onPress={list.retry} />
      </View>
    );
  } else if (empty) {
    body = (
      <View style={styles.state}>
        <EmptyState
          icon={kind === 'reposts' ? 'repeat' : 'heart-outline'}
          title={t(kind === 'reposts' ? 'feed.engagers.emptyReposts' : 'feed.engagers.emptyLikes')}
          compact
        />
      </View>
    );
  } else {
    body = (
      <FlatList
        data={list.items}
        keyExtractor={keyOf}
        renderItem={renderItem}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        style={styles.list}
        ListFooterComponent={list.status === 'loadingMore' ? <ActivityIndicator style={styles.more} /> : null}
      />
    );
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={after.run}
      title={t(kind === 'reposts' ? 'feed.engagers.reposts' : 'feed.engagers.likes')}
      subtitle={list.total ? t('feed.engagers.people', { count: list.total }) : undefined}
    >
      {body}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 460 },
  more: { marginVertical: Spacing.md },
  state: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xl, paddingHorizontal: Spacing.screenX },
  skeletons: { paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.lg },
  skeleton: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
  skeletonText: { flex: 1, gap: Spacing.xs },
});
