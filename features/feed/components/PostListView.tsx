import { useTheme } from '@/constants/theme';
import { FlashList } from '@shopify/flash-list';
import type { ReactElement } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet } from 'react-native';
import { useFeedList } from '../hooks/useFeedList';
import type { Page } from '../types';
import { FeedRow } from './FeedRow';
import { FeedError, FeedSkeleton, LoadMoreError } from './states/FeedStates';

const keyOf = (key: string) => key;
const renderRow = ({ item }: { item: string }) => <FeedRow itemKey={item} />;

type Props = {
  list: string;
  fetchPage: (cursor: string | null) => Promise<Page>;
  header?: ReactElement;
  /** Liste boş ve bittiğinde. */
  empty?: ReactElement;
  bottomInset?: number;
};

/** Etiket ve Teoriler gibi tek listeli sayfalar: başlık + kartlar + durumlar. */
export function PostListView({ list, fetchPage, header, empty, bottomInset = 0 }: Props) {
  const { colors } = useTheme();
  const state = useFeedList(list, fetchPage);
  const blank = state.keys.length === 0;
  const placeholder = !blank ? null
    : state.status === 'error' ? <FeedError onRetry={state.retry} />
      : state.exhausted ? empty ?? null
        : <FeedSkeleton />;
  const footer = state.status === 'loadingMore' ? <ActivityIndicator style={styles.spinner} color={colors.primary} />
    : state.status === 'error' && !blank ? <LoadMoreError onRetry={state.retry} /> : null;

  return (
    <FlashList
      data={state.keys}
      keyExtractor={keyOf}
      renderItem={renderRow}
      onEndReached={state.loadMore}
      onEndReachedThreshold={0.6}
      ListHeaderComponent={header}
      ListEmptyComponent={placeholder}
      ListFooterComponent={footer}
      refreshControl={
        <RefreshControl refreshing={state.status === 'refreshing'} onRefresh={state.refresh} tintColor={colors.primary} />
      }
      contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({ spinner: { marginVertical: 24 } });
