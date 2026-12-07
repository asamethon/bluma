import { Sheet, Text } from '@/components/ui';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { readerPreferenceActions } from '@/store/readerPreferences';
import type { SongPath } from '@/store/slices/preferencesSlice';
import type { ChapterSong } from '@/types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useReaderFeatures } from '../../../hooks/useReaderFeatures';
import { trackSongPathSelect } from '../../../services/readerEvents';
import { playChapterSong } from '../../../services/song/songPlayback';
import type { ReaderColors } from '../types';
import { ListeningPathOption } from './ListeningPathOption';

type Props = {
  visible: boolean;
  /** İlk ▶'den açıldıysa seçimden sonra şarkı çalar. */
  play: boolean;
  colors: ReaderColors;
  song: ChapterSong | null;
  storyId: string;
  chapterKey: string | null;
  onClose: () => void;
};

/**
 * "Şarkıları nasıl dinlersin?": ilk ▶'de bir kez, sonra kartın "Değiştir"i ve
 * Okuma Ayarları › Şarkı çalma yolu. Apple Music yalnız iOS'ta ve açıkken.
 */
export function ListeningPathSheet({ visible, play, colors, song, storyId, chapterKey, onClose }: Props) {
  const { t } = useTranslation();
  const { appleMusic } = useReaderFeatures();
  const saved = useAppSelector(state => state.preferences.songPath);
  const paths: SongPath[] = appleMusic ? ['appleMusic', 'youtube', 'spotify'] : ['youtube', 'spotify'];
  const initial = saved && paths.includes(saved) ? saved : paths[0];
  const [choice, setChoice] = useState<SongPath | null>(null);
  const selected = choice ?? initial;
  const palette = { surface: colors.surface, text: colors.text, textSecondary: colors.textSecondary, border: colors.border };

  const confirm = () => {
    trackSongPathSelect(selected, play ? 'first_play' : 'settings');
    void readerPreferenceActions.setSongPath(selected);
    if (play && song && chapterKey) void playChapterSong({ song, path: selected, storyId, chapterId: chapterKey, source: 'card' });
    setChoice(null);
    onClose();
  };
  const close = () => {
    setChoice(null);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={close} title={t('reader.songPathTitle')} palette={palette}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="body" color={colors.textSecondary}>{t('reader.songPathIntro')}</Text>
        {paths.map(path => (
          <ListeningPathOption key={path} colors={colors} path={path} selected={selected === path} onSelect={setChoice} />
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={confirm}
          style={({ pressed }) => [styles.continue, { backgroundColor: colors.accent, opacity: pressed ? Motion.pressOpacity : 1 }]}
        >
          <Text variant="bodyStrong" color={colors.onAccent}>{t('reader.songPathContinue')}</Text>
        </Pressable>
        <Text variant="caption" color={colors.textSecondary} style={styles.credit}>{t('reader.itunesCredit')}</Text>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.screenX, gap: 10, paddingBottom: Spacing.sm },
  continue: { marginTop: Spacing.sm, height: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  credit: { textAlign: 'center' },
});
