import { Text } from '@/components/ui';
import { Motion, Radius, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { trackSoundPanelOpen } from '../../../services/readerEvents';
import { formatSongProgress } from '../../../utils/songTime';
import type { ReaderColors } from '../types';
import { SongPlayButton } from './SongPlayButton';

type Props = { colors: ReaderColors; onOpenSound: () => void };

/**
 * Apple Music çalarken alt çubuğun hemen üstünde: kapak, şarkı, "sanatçı ·
 * konum / süre", karışan ambiyans sayısı (Ses panelini açar) ve ⏸/▶.
 * Alt çubukla birlikte gizlenir; şarkı sürer (Çubuksuz panosu).
 */
export function MusicBar({ colors, onOpenSound }: Props) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  const now = useAppSelector(state => (state.readerSong.nowPlaying?.path === 'appleMusic' ? state.readerSong.nowPlaying : null));
  const mixing = useAppSelector(state => Object.keys(state.readerAudio.ambience).length);
  if (!now) return null;

  const openSound = () => {
    trackSoundPanelOpen('music_bar');
    onOpenSound();
  };

  return (
    <View style={[styles.bar, { backgroundColor: colors.background, borderTopColor: colors.border, borderTopWidth: borders.hair }]}>
      <MusicBarProgress color={colors.accent} />
      <View style={[styles.art, { backgroundColor: colors.accentSoft }]}>
        <Ionicons name="musical-notes-outline" size={15} color={colors.accent} />
        {now.artworkUrl ? (
          <Image source={{ uri: now.artworkUrl }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
        ) : null}
      </View>
      <View style={styles.copy}>
        <Text variant="label" color={colors.text} numberOfLines={1}>{now.title}</Text>
        <MusicBarTime colors={colors} artist={now.artist} />
      </View>
      {mixing ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reader.ambienceMixing', { n: mixing })}
          hitSlop={8}
          onPress={openSound}
          style={({ pressed }) => [styles.chip, { backgroundColor: colors.surface, opacity: pressed ? Motion.pressOpacity : 1 }]}
        >
          <Ionicons name="rainy-outline" size={14} color={colors.onAccentSoft} />
          <Text variant="labelSm" color={colors.text}>{mixing}</Text>
        </Pressable>
      ) : null}
      <SongPlayButton status={now.status} onPlay={() => {}} size={44} background="transparent" color={colors.text} />
    </View>
  );
}

/** Saniyede bir değişen parçalar ayrı: barın geri kalanı yeniden çizilmez. */
function MusicBarTime({ colors, artist }: { colors: ReaderColors; artist: string }) {
  const time = useAppSelector(state => Math.floor(state.readerSong.progress.time));
  const duration = useAppSelector(state => Math.round(state.readerSong.progress.duration));
  return (
    <Text variant="caption" color={colors.textSecondary} numberOfLines={1}>
      {`${artist} · ${formatSongProgress(time, duration)}`}
    </Text>
  );
}

function MusicBarProgress({ color }: { color: string }) {
  const ratio = useAppSelector(state => {
    const { time, duration } = state.readerSong.progress;
    return duration > 0 ? Math.min(1, Math.round((time / duration) * 200) / 200) : 0;
  });
  return <View pointerEvents="none" style={[styles.progress, { width: `${ratio * 100}%`, backgroundColor: color }]} />;
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '100%',
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 16,
    paddingRight: 12,
  },
  progress: { position: 'absolute', left: 0, top: -1, height: 2 },
  art: { width: 36, height: 36, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  chip: { height: 28, paddingHorizontal: 8, borderRadius: Radius.sm, flexDirection: 'row', alignItems: 'center', gap: 4 },
});
