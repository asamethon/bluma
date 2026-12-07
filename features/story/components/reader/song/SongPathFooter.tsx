import { Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { SongPath } from '@/store/slices/preferencesSlice';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSongStatus } from '../../../hooks/useSongState';
import { formatSongProgress } from '../../../utils/songTime';
import type { ReaderColors } from '../types';

type Props = { colors: ReaderColors; path: SongPath | null; trackId: number; onChange: () => void };

/**
 * Şarkı kartının alt satırı: kartın birincil düğmesinin ne yapacağı her
 * durumda yazar ("Apple Music’te çalar · Değiştir", "Spotify’da açılır",
 * çalarken "Apple Music’te çalıyor · 1:34 / 3:42"). Yol seçilmemişse ▶ önce sorar.
 */
export function SongPathFooter({ colors, path, trackId, onChange }: Props) {
  const { t } = useTranslation();
  const status = useSongStatus(trackId);
  const icon = path === 'spotify' ? 'open-outline' : 'play';
  const label = !path
    ? t('reader.songPathNone')
    : status === 'pending' ? t('reader.songPlayerSoon') : t(`reader.songPathAction.${path}`);

  return (
    <View style={styles.row}>
      {status && status !== 'pending' ? (
        <SongProgressLabel colors={colors} paused={status === 'paused'} />
      ) : (
        <>
          <Ionicons name={icon} size={12} color={colors.textSecondary} />
          <Text variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.flex}>{label}</Text>
        </>
      )}
      <Pressable accessibilityRole="button" hitSlop={10} onPress={onChange}>
        <Text variant="label" color={colors.onAccentSoft}>{path ? t('reader.songPathChange') : t('reader.songPathPick')}</Text>
      </Pressable>
    </View>
  );
}

/** Saniyede bir değişen kısım ayrı bileşende: kartın geri kalanı yeniden çizilmez. */
function SongProgressLabel({ colors, paused }: { colors: ReaderColors; paused: boolean }) {
  const { t } = useTranslation();
  const path = useAppSelector(state => (state.readerSong.nowPlaying?.path === 'youtube' ? 'youtube' : 'appleMusic'));
  const time = useAppSelector(state => Math.floor(state.readerSong.progress.time));
  const duration = useAppSelector(state => Math.round(state.readerSong.progress.duration));
  return (
    <>
      <Ionicons name={paused ? 'pause' : 'stats-chart'} size={13} color={colors.accent} />
      <Text variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.flex}>
        <Text variant="label" color={colors.onAccentSoft} style={styles.strong}>
          {paused ? t(`reader.songPausedOn.${path}`) : t(`reader.songPlayingOn.${path}`)}
        </Text>
        {` · ${formatSongProgress(time, duration)}`}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: Spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  strong: { fontSize: 12.5, lineHeight: 17 },
});
