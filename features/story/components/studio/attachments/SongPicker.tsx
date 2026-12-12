import { Button, Sheet, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { SongSearchList } from '@/features/song/components/SongSearchList';
import type { Song } from '@/types/song';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { ChapterAttachmentsModel } from '../../../hooks/useChapterAttachments';
import { findYouTubeVideo, type YouTubeMatch } from '../../../services/song/youtubeApi';
import { SongPreviewCard } from './SongPreviewCard';

/** Sayfa her açılışta yeniden kurulur (Sheet kapanınca içerik düşer): seçim kayıtlı şarkıdan başlar. */
function SongPickerBody({ a }: { a: ChapterAttachmentsModel }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [picked, setPicked] = useState<Song | null>(a.song);
  // Seçilen şarkının YouTube'daki durumu (okurun varsayılan yolu): yok ya da hiçbir aday
  // gömülemiyorsa yazar uyarılır. Sonuç sunucuda önbelleğe girer, okur aynı cevabı alır.
  const [check, setCheck] = useState<{ trackId: number; status: YouTubeMatch['status'] } | null>(null);
  const onToggle = useCallback((song: Song) => {
    setPicked(song);
    void findYouTubeVideo(song.trackId).then(match => setCheck({ trackId: song.trackId, status: match.status }));
  }, []);
  const notPlayable = !!picked && check?.trackId === picked.trackId && ['no_match', 'unplayable'].includes(check.status);
  const unchanged = !picked || picked.trackId === a.song?.trackId;

  const save = () => {
    if (picked && !unchanged) a.setSong(picked);
    a.close();
  };
  const remove = () => {
    a.setSong(null);
    a.close();
  };

  return (
    <>
      {picked ? <SongPreviewCard song={picked} /> : null}
      {notPlayable ? (
        <Text variant="caption" color={colors.warning} style={styles.warn} testID="song-not-playable">{t('studio.songNotPlayable')}</Text>
      ) : null}
      <SongSearchList
        selectedId={picked?.trackId ?? null}
        addLabel={t('studio.attachments.song.select')}
        onToggle={onToggle}
        maxHeight={picked ? 260 : 380}
      />
      <View style={styles.actions}>
        {a.song ? (
          <Button label={t('studio.attachments.song.remove')} variant="ghost" palette={{ fg: colors.error }} onPress={remove} style={styles.remove} />
        ) : null}
        <Button label={t('studio.attachments.song.confirm')} disabled={unchanged} onPress={save} style={styles.confirm} />
      </View>
      <Text variant="caption" tone="textSecondary" style={styles.note}>{t('feed.compose.song.attribution')}</Text>
    </>
  );
}

/** Bölüm şarkısı: arama (Akış'la ortak), "Okur böyle görecek" önizlemesi, kaldırma. */
export function SongPicker({ a }: { a: ChapterAttachmentsModel }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={a.panel === 'song'} onClose={a.close} title={t('studio.attachments.song.title')}>
      <SongPickerBody a={a} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md },
  remove: { flex: 1 },
  confirm: { flex: 1.4 },
  warn: { paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.sm },
  note: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.sm },
});
