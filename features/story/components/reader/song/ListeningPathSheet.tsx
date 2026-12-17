import { Sheet, Text } from '@/components/ui';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { SongPath } from '@/store/slices/preferencesSlice';
import type { ChapterSong } from '@/types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import type { ReaderOverlay } from '../../../hooks/useReaderUi';
import { useReaderFeatures } from '../../../hooks/useReaderFeatures';
import { resolveAppleMusicUrl } from '../../../services/song/appleMusicLink';
import { listeningPaths, usableSongPath } from '../../../services/song/listeningPaths';
import { changeSongPath } from '../../../services/song/songPath';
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
  /** Apple Music izni yoksa sayfa kapanınca bağlama açıklaması açılır. */
  onOpen: (overlay: Exclude<ReaderOverlay, null>) => void;
};

/**
 * "Şarkıları nasıl dinlersin?": ilk ▶'de bir kez, sonra kartın "Değiştir"i ve
 * Okuma Ayarları › Şarkı çalma yolu. Bluma'da Apple Music çalma yalnız iOS'ta ve
 * bayrak açıkken; o yokken (bayrak kapalı, Android) "Apple Music'te aç", bağlantı varsa.
 */
export function ListeningPathSheet({ visible, play, colors, song, storyId, chapterKey, onClose, onOpen }: Props) {
  const { t } = useTranslation();
  const { appleMusic } = useReaderFeatures();
  const saved = useAppSelector(state => state.preferences.songPath);
  // Şarkı bilinmiyorsa (ayarlardan) bağlantı seçeneği gösterilir; çalarken bağlantı yoksa YouTube'a düşer.
  const availability = { appleMusic, appleMusicLink: !song || !!resolveAppleMusicUrl(song) };
  const paths = listeningPaths(availability);
  // Kayıt yoksa ön seçim Bluma'da çalan ilk yol (dış bağlantı değil).
  const initial = usableSongPath(saved, availability) ?? (paths.find(path => path !== 'appleMusicLink') ?? paths[0]);
  const [choice, setChoice] = useState<SongPath | null>(null);
  // Onaylanıp sayfa kapanınca çalınacak yol (izin penceresi modalın üstünde açılamaz).
  const [queued, setQueued] = useState<SongPath | null>(null);
  const selected = choice ?? initial;
  const palette = { surface: colors.surface, text: colors.text, textSecondary: colors.textSecondary, border: colors.border };

  const confirm = () => {
    void changeSongPath(selected, play ? 'first_play' : 'settings');
    setQueued(play ? selected : null);
    setChoice(null);
    onClose();
  };
  const afterClose = () => {
    setQueued(null);
    if (!queued || !song || !chapterKey) return;
    void playChapterSong({ song, path: queued, storyId, chapterId: chapterKey, source: 'card' }).then(result => {
      if (result === 'connect') onOpen('appleConnect');
    });
  };
  const close = () => {
    setChoice(null);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={close} onClosed={afterClose} title={t('reader.songPathTitle')} palette={palette}>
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
