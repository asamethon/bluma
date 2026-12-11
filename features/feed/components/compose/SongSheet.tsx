import { Sheet, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { SongSearchList } from '@/features/song/components/SongSearchList';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { FeedSong } from '../../types';

/** "Şarkı ekle": iTunes'ta arar; seçilen şarkı gönderiye iliştirilir. */
export function SongSheet({ visible, selectedId, onPick, onClose }: {
  visible: boolean; selectedId: number | null; onPick: (song: FeedSong | null) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const onToggle = useCallback((song: FeedSong) => {
    if (song.trackId === selectedId) return onPick(null);
    onPick(song);
    onClose();
  }, [onClose, onPick, selectedId]);

  return (
    <Sheet visible={visible} onClose={onClose} title={t('feed.compose.song.title')}>
      <SongSearchList selectedId={selectedId} addLabel={t('feed.compose.song.add')} onToggle={onToggle} />
      <View style={styles.note}>
        <Text variant="caption" tone="textSecondary">{t('feed.compose.song.note')}</Text>
        <Text variant="caption" tone="textSecondary">{t('feed.compose.song.attribution')}</Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md, gap: 2 },
});
