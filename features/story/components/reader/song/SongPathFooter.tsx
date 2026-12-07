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
import { BrandBadge } from './BrandBadge';

type Props = { colors: ReaderColors; path: SongPath | null; trackId: number; onChange: () => void };

/**
 * Şarkı kartının alt satırı: seçili yol (marka rozeti + ne olacağı) ya da
 * çalarken "Çalıyor · 1:34 / 3:42", ve "Değiştir". YouTube oynatıcısı
 * PR 3.8'de; o zamana kadar istek beklediğini söyler.
 */
export function SongPathFooter({ colors, path, trackId, onChange }: Props) {
  const { t } = useTranslation();
  const status = useSongStatus(trackId);
  if (!path) return null;

  return (
    <View style={styles.row}>
      {status && status !== 'pending' ? (
        <SongProgressLabel colors={colors} paused={status === 'paused'} />
      ) : (
        <>
          <BrandBadge colors={colors} label={t(`reader.brandBadge.${path}`)} />
          <Text variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.flex}>
            {status === 'pending' ? t('reader.songPlayerSoon') : t(`reader.songPathNote.${path}`)}
          </Text>
        </>
      )}
      <Pressable accessibilityRole="button" hitSlop={10} onPress={onChange}>
        <Text variant="label" color={colors.onAccentSoft}>{t('reader.songPathChange')}</Text>
      </Pressable>
    </View>
  );
}

/** Saniyede bir değişen kısım ayrı bileşende: kartın geri kalanı yeniden çizilmez. */
function SongProgressLabel({ colors, paused }: { colors: ReaderColors; paused: boolean }) {
  const { t } = useTranslation();
  const time = useAppSelector(state => Math.floor(state.readerSong.progress.time));
  const duration = useAppSelector(state => Math.round(state.readerSong.progress.duration));
  return (
    <>
      <Ionicons name={paused ? 'pause' : 'stats-chart'} size={13} color={colors.accent} />
      <Text variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.flex}>
        <Text variant="label" color={colors.onAccentSoft} style={styles.strong}>
          {paused ? t('reader.songPaused') : t('reader.songPlaying')}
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
