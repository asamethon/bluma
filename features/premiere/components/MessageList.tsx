import { Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import type { PremiereMessage } from '../types';
import { lastServerId, unseenCount, visibleMessages } from '../utils/messages';
import { MessageRow } from './MessageRow';
import { NewMessagesPill } from './NewMessagesPill';

const EMPTY: PremiereMessage[] = [];
const EMPTY_IDS: string[] = [];
/** Alttan bu kadar uzaktaysa kullanıcı "yukarıda" sayılır. */
const AWAY_PX = 80;

type Props = { chapterId: string; onMore: (message: PremiereMessage) => void };

/**
 * Mesaj listesi: `inverted` FlatList, yeni mesaj altta. Kullanıcı yukarıdaysa
 * gördüğü son kimlik tutulur ve sonrakiler "N yeni mesaj" hapında sayılır.
 */
export function MessageList({ chapterId, onMore }: Props) {
  const { t } = useTranslation();
  const listRef = useRef<FlatList<PremiereMessage>>(null);
  const messages = useAppSelector(state => state.premiere.messages[chapterId] ?? EMPTY);
  const hidden = useAppSelector(state => state.premiere.hidden[chapterId] ?? EMPTY_IDS);
  const blocked = useAppSelector(state => state.safety.blocked.users);
  const visible = useMemo(
    () => visibleMessages(messages, new Set(blocked.map(user => user.id)), new Set(hidden)),
    [blocked, hidden, messages],
  );
  const data = useMemo(() => [...visible].reverse(), [visible]);
  // Yukarıdayken görülen son mesaj; altta iken null (hap yok).
  const [seenId, setSeenId] = useState<string | null>(null);
  const unseen = unseenCount(visible, seenId);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const away = event.nativeEvent.contentOffset.y > AWAY_PX;
    setSeenId(current => (away ? current ?? lastServerId(visible) : null));
  }, [visible]);
  const toBottom = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
    setSeenId(null);
  }, []);
  const renderItem = useCallback(
    ({ item }: { item: PremiereMessage }) => <MessageRow message={item} onMore={onMore} />,
    [onMore],
  );

  return (
    <View style={styles.root}>
      <FlatList
        ref={listRef}
        inverted
        data={data}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        onScroll={onScroll}
        scrollEventThrottle={64}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: AWAY_PX }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="caption" tone="textSecondary" center>{t('premiere.room.empty')}</Text>
          </View>
        }
        contentContainerStyle={styles.content}
      />
      <NewMessagesPill count={unseen} onPress={toBottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingVertical: Spacing.sm },
  empty: { padding: Spacing.xxl },
});
