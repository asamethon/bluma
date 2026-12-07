import { Motion, Radius } from '@/constants/theme';
import type { NowPlaying } from '@/store/slices/readerSongSlice';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { pauseSong, resumeSong } from '../../../services/song/songControls';

type Props = {
  /** Bu şarkının Bluma içi durumu; null = çalmıyor (▶ `onPlay`). */
  status: NowPlaying['status'] | null;
  onPlay: () => void;
  size: 48 | 44;
  background: string;
  color: string;
};

/**
 * ▶ / ⏸ / yükleniyor — şarkı kartı, MusicBar ve Ses paneli aynı düğmeyi kullanır.
 * Duraklatılmış şarkı ▶ ile sürer (Apple Music şimdilik baştan; bkz. resumeAppleMusic).
 */
export function SongPlayButton({ status, onPlay, size, background, color }: Props) {
  const { t } = useTranslation();
  const playing = status === 'playing';
  const onPress = playing ? pauseSong : status === 'paused' ? resumeSong : onPlay;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={playing ? t('reader.songPause') : t('reader.songPlay')}
      disabled={status === 'loading'}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { width: size, height: size, backgroundColor: background, opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      {status === 'loading' ? (
        <ActivityIndicator color={color} />
      ) : (
        <Ionicons name={playing ? 'pause' : 'play'} size={22} color={color} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
