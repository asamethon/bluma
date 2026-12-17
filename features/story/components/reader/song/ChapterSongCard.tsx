import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { ChapterSong } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReaderOverlay } from '../../../hooks/useReaderUi';
import { useReaderFeatures } from '../../../hooks/useReaderFeatures';
import { useSongStatus } from '../../../hooks/useSongState';
import { resolveAppleMusicUrl } from '../../../services/song/appleMusicLink';
import { usableSongPath } from '../../../services/song/listeningPaths';
import { playChapterSong } from '../../../services/song/songPlayback';
import type { ReaderColors } from '../types';
import { MusicNotice } from './MusicNotice';
import { SongPathFooter } from './SongPathFooter';
import { SongPlayButton } from './SongPlayButton';

type Props = {
  colors: ReaderColors;
  song: ChapterSong | null;
  storyId: string;
  chapterKey: string | null;
  /** Dinleme yolu (ilk ▶ ya da "Değiştir") ve Apple Music bağlama sayfaları. */
  onOpen: (overlay: Exclude<ReaderOverlay, null>) => void;
};

/**
 * Bölüm künyesinin altında, metinle kayan bölüm şarkısı kartı. Şarkısız
 * bölümde hiç çizilmez. ▶ seçili yoldan çalar; yol seçilmemişse önce sorar,
 * Apple Music izni yoksa önce bağlama açıklamasını açar.
 */
export function ChapterSongCard({ colors, song, storyId, chapterKey, onOpen }: Props) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  const features = useReaderFeatures();
  const saved = useAppSelector(state => state.preferences.songPath);
  const status = useSongStatus(song?.trackId);
  if (!features.song || !song || !chapterKey) return null;
  const path = usableSongPath(saved, { appleMusic: features.appleMusic, appleMusicLink: !!resolveAppleMusicUrl(song) });

  const play = (chosen = path) => {
    if (!chosen) return onOpen('songPathPlay');
    void playChapterSong({ song, path: chosen, storyId, chapterId: chapterKey, source: 'card' }).then(result => {
      if (result === 'connect') onOpen('appleConnect');
    });
  };
  // Dış uygulamada açılan yollar: ▶ yerine "aç" düğmesi.
  const external = path === 'spotify' || path === 'appleMusicLink';

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { borderColor: colors.border, borderWidth: borders.hair, backgroundColor: colors.surface }]}>
        <View style={[styles.art, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name="musical-notes-outline" size={24} color={colors.accent} />
          {song.artworkUrl ? (
            <Image source={{ uri: song.artworkUrl }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
          ) : null}
        </View>
        <View style={styles.copy}>
          <Text variant="overline" color={colors.textSecondary}>{t('reader.chapterSong')}</Text>
          <Text variant="subheading" color={colors.text} numberOfLines={1} style={styles.title}>{song.title}</Text>
          <Text variant="caption" color={colors.textSecondary} numberOfLines={1}>{song.artist}</Text>
        </View>
        {external ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => play()}
            style={({ pressed }) => [styles.spotify, { borderColor: colors.border, opacity: pressed ? Motion.pressOpacity : 1 }]}
          >
            <Ionicons name="open-outline" size={16} color={colors.text} />
            <Text variant="label" color={colors.text}>{t(`reader.songPaths.${path}`)}</Text>
          </Pressable>
        ) : (
          <SongPlayButton
            status={status}
            onPlay={() => play()}
            size={48}
            background={colors.accent}
            color={colors.onAccent}
          />
        )}
      </View>
      <SongPathFooter colors={colors} path={path} trackId={song.trackId} onChange={() => onOpen('songPath')} />
      <MusicNotice colors={colors} trackId={song.trackId} onPlayYouTube={() => play('youtube')} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: Spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.lg },
  art: { width: 56, height: 56, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  title: { marginTop: 2 },
  spotify: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
