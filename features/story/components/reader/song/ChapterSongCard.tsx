import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { ChapterSong } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useReaderFeatures } from '../../../hooks/useReaderFeatures';
import { playChapterSong } from '../../../services/song/songPlayback';
import type { ReaderColors } from '../types';
import { SongPathFooter } from './SongPathFooter';

type Props = {
  colors: ReaderColors;
  song: ChapterSong | null;
  storyId: string;
  chapterKey: string | null;
  /** Dinleme yolu sayfası: ilk ▶'de (`play`) ya da "Değiştir" ile. */
  onChoosePath: (play: boolean) => void;
};

/**
 * Bölüm künyesinin altında, metinle kayan bölüm şarkısı kartı. Şarkısız
 * bölümde hiç çizilmez. ▶ seçili yoldan çalar; yol seçilmemişse önce sorar.
 */
export function ChapterSongCard({ colors, song, storyId, chapterKey, onChoosePath }: Props) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  const features = useReaderFeatures();
  const saved = useAppSelector(state => state.preferences.songPath);
  if (!features.song || !song || !chapterKey) return null;
  const path = saved === 'appleMusic' && !features.appleMusic ? null : saved;

  const play = () => {
    if (!path) return onChoosePath(true);
    void playChapterSong({ song, path, storyId, chapterId: chapterKey, source: 'card' });
  };
  const spotify = path === 'spotify';

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { borderColor: colors.border, borderWidth: borders.hair, backgroundColor: colors.background }]}>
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
        {spotify ? (
          <Pressable
            accessibilityRole="link"
            onPress={play}
            style={({ pressed }) => [styles.spotify, { borderColor: colors.border, opacity: pressed ? Motion.pressOpacity : 1 }]}
          >
            <Ionicons name="open-outline" size={16} color={colors.text} />
            <Text variant="label" color={colors.text}>{t('reader.songPaths.spotify')}</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('reader.playSong', { title: song.title })}
            onPress={play}
            style={({ pressed }) => [styles.play, { backgroundColor: colors.accent, opacity: pressed ? Motion.pressOpacity : 1 }]}
          >
            <Ionicons name="play" size={22} color={colors.onAccent} />
          </Pressable>
        )}
      </View>
      <SongPathFooter colors={colors} path={path} trackId={song.trackId} onChange={() => onChoosePath(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: Spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.lg },
  art: { width: 56, height: 56, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  title: { marginTop: 2 },
  play: { width: 48, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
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
