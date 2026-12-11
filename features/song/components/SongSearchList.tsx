import { EmptyState, TextField } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import type { Song } from '@/types/song';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, StyleSheet } from 'react-native';
import { useSongSearch } from '../hooks/useSongSearch';
import { SongResultRow } from './SongResultRow';

type Props = {
  selectedId: number | null;
  /** Seçilmemiş satırın düğmesi (Akış "Ekle", bölüm şarkısı "Seç"). */
  addLabel: string;
  onToggle: (song: Song) => void;
  /** Liste yüksekliği sınırı; alt sayfada boyunu çağıran belirler. */
  maxHeight?: number;
};

/**
 * iTunes şarkı araması: arama alanı + sonuç listesi. Akış oluşturmanın
 * SongSheet'i ve editörün SongPicker'ı aynı arama ve satırı kullanır.
 */
export function SongSearchList({ selectedId, addLabel, onToggle, maxHeight = 420 }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const search = useSongSearch(query);
  const renderItem = useCallback(
    ({ item }: { item: Song }) => (
      <SongResultRow song={item} selected={item.trackId === selectedId} addLabel={addLabel} onToggle={onToggle} />
    ),
    [addLabel, onToggle, selectedId],
  );
  const empty = search.loading
    ? <ActivityIndicator color={colors.primary} style={styles.loading} />
    : search.failed || search.empty
      ? <EmptyState icon="musical-notes-outline" title={t(search.failed ? 'feed.compose.song.error' : 'feed.compose.song.empty')} />
      : null;

  return (
    <>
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
        style={{ maxHeight }}
        ListEmptyComponent={empty}
      />
    </>
  );
}

const styles = StyleSheet.create({
  field: { marginHorizontal: Spacing.screenX, marginBottom: Spacing.sm },
  loading: { marginVertical: Spacing.xl },
});
