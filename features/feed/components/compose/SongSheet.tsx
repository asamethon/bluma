import { EmptyState, Sheet, Text, TextField } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { useSongSearch } from '../../hooks/useSongSearch';
import type { FeedSong } from '../../types';
import { SongResultRow } from './SongResultRow';

/** "Şarkı ekle": iTunes'ta arar; seçilen şarkı gönderiye iliştirilir. */
export function SongSheet({ visible, selectedId, onPick, onClose }: {
  visible: boolean; selectedId: number | null; onPick: (song: FeedSong | null) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const search = useSongSearch(query);
  const onToggle = useCallback((song: FeedSong) => {
    if (song.trackId === selectedId) return onPick(null);
    onPick(song);
    onClose();
  }, [onClose, onPick, selectedId]);
  const renderItem = useCallback(
    ({ item }: { item: FeedSong }) => <SongResultRow song={item} selected={item.trackId === selectedId} onToggle={onToggle} />,
    [onToggle, selectedId],
  );
  const empty = search.loading
    ? <ActivityIndicator color={colors.primary} style={styles.loading} />
    : search.failed || search.empty
      ? <EmptyState icon="musical-notes-outline" title={t(search.failed ? 'feed.compose.song.error' : 'feed.compose.song.empty')} />
      : null;

  return (
    <Sheet visible={visible} onClose={onClose} title={t('feed.compose.song.title')}>
      <TextField
        icon="search"
        value={query}
        onChangeText={setQuery}
        placeholder={t('feed.compose.song.placeholder')}
        autoCorrect={false}
        returnKeyType="search"
        containerStyle={styles.field}
      />
      <FlatList
        data={search.songs}
        keyExtractor={song => String(song.trackId)}
        renderItem={renderItem}
        extraData={selectedId}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        ListEmptyComponent={empty}
      />
      <View style={styles.note}>
        <Text variant="caption" tone="textSecondary">{t('feed.compose.song.note')}</Text>
        <Text variant="caption" tone="textSecondary">{t('feed.compose.song.attribution')}</Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  field: { marginHorizontal: Spacing.screenX, marginBottom: Spacing.sm },
  list: { maxHeight: 420 },
  loading: { marginVertical: Spacing.xl },
  note: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md, gap: 2 },
});
