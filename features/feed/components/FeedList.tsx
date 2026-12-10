import { useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useCallback, useRef } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useFeedList } from '../hooks/useFeedList';
import { useEventLiveReaders } from '../hooks/useEventLiveReaders';
import { useFeedSuggestions } from '../hooks/useFeedSuggestions';
import { useNewPostsPoll } from '../hooks/useNewPostsPoll';
import { feedActions, tabFetchers } from '../services/feedActions';
import type { FeedTab } from '../types';
import { tabList } from '../utils/listKeys';
import { parseSuggestionKey } from '../utils/suggestions';
import { SuggestionCard } from './cards/SuggestionCard';
import { FeedRow } from './FeedRow';
import { NewPostsPill } from './NewPostsPill';
import { FeedEndShelf } from './states/FeedEndShelf';
import { FeedError, FeedSkeleton, FollowingEmpty, LoadMoreError } from './states/FeedStates';

const SCROLLED_AFTER = 160;
const keyOf = (key: string) => key;
const renderRow = ({ item }: { item: string }) => {
  const suggestion = parseSuggestionKey(item);
  return suggestion ? <SuggestionCard storyId={suggestion.storyId} reason={suggestion.reason} /> : <FeedRow itemKey={item} />;
};
const rowType = (item: string) => (parseSuggestionKey(item) ? 'suggestion' : 'item');

/** Bir sekmenin listesi: satırlar, durumlar, yeni gönderi balonu ve yoklama. */
export function FeedList({ tab }: { tab: FeedTab }) {
  const { colors } = useTheme();
  const isGuest = useAppSelector(s => s.auth.isGuest);
  const listRef = useRef<FlashListRef<string>>(null);
  const guestFollowing = tab === 'following' && isGuest;
  const list = useFeedList(tabList(tab), tabFetchers[tab], !guestFollowing);
  useNewPostsPoll(tab);
  useEventLiveReaders(list.keys);
  // Öneriler yalnız Senin İçin'de ve ilk sayfa geldikten sonra (iskelet/hata hâlinde değil).
  const settled = list.keys.length > 0 || list.exhausted;
  const suggestions = useFeedSuggestions(list.keys, tab === 'for_you' && settled);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    feedActions.setScrolled(tab, event.nativeEvent.contentOffset.y > SCROLLED_AFTER);
  }, [tab]);
  const showNew = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
    void feedActions.refreshTab(tab);
  }, [tab]);
  const refresh = useCallback(() => void feedActions.refreshTab(tab), [tab]);

  if (guestFollowing) return <FollowingEmpty guest />;
  const empty = list.keys.length === 0;
  if (empty && (list.status === 'loading' || (list.status === 'idle' && !list.exhausted))) return <FeedSkeleton />;
  if (empty && list.status === 'error') return <FeedError onRetry={list.retry} />;

  const footer = list.status === 'loadingMore' ? <ActivityIndicator style={styles.spinner} color={colors.primary} />
    : list.status === 'error' ? <LoadMoreError onRetry={list.retry} />
      : list.exhausted && tab === 'for_you' ? <FeedEndShelf stories={suggestions.shelf} /> : null;

  return (
    <View style={styles.root}>
      <NewPostsPill tab={tab} onPress={showNew} />
      <FlashList
        ref={listRef}
        data={suggestions.rows}
        keyExtractor={keyOf}
        renderItem={renderRow}
        getItemType={rowType}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.6}
        onScroll={onScroll}
        scrollEventThrottle={64}
        ListEmptyComponent={tab === 'following' ? <FollowingEmpty guest={false} /> : null}
        ListFooterComponent={footer}
        refreshControl={
          <RefreshControl refreshing={list.status === 'refreshing'} onRefresh={refresh} tintColor={colors.primary} />
        }
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  spinner: { paddingVertical: 24 },
  // Sekme çubuğunun altında kalmasın (Ana Sayfa ile aynı pay).
  content: { paddingBottom: 140 },
});
