import { Sheet, Text } from '@/components/ui';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { readerPreferenceActions } from '@/store/readerPreferences';
import type { ChapterSong } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { trackSongPathSelect } from '../../../services/readerEvents';
import { connectAppleMusic } from '../../../services/song/appleMusicPlayback';
import { playChapterSong } from '../../../services/song/songPlayback';
import type { ReaderColors } from '../types';
import { BrandBadge } from './BrandBadge';
import { hasBrandBadge } from './brandBadges';

type Props = {
  visible: boolean;
  colors: ReaderColors;
  song: ChapterSong | null;
  storyId: string;
  chapterKey: string | null;
  onClose: () => void;
};

type Next = 'connect' | 'youtube' | null;

/**
 * Sistem izninden önce açıklama (karar §10-8). "Bağlan" iPhone'un izin
 * penceresini sayfa TAMAMEN kapandıktan sonra açar (kapanan modalın üstünde
 * açılan sistem penceresi kaybolur); "YouTube ile devam et" yolu değiştirir.
 */
export function AppleMusicConnectSheet({ visible, colors, song, storyId, chapterKey, onClose }: Props) {
  const { t } = useTranslation();
  const [next, setNext] = useState<Next>(null);
  const palette = { surface: colors.surface, text: colors.text, textSecondary: colors.textSecondary, border: colors.border };

  const choose = (value: Next) => {
    setNext(value);
    onClose();
  };
  const afterClose = () => {
    setNext(null);
    if (!song || !chapterKey || !next) return;
    if (next === 'connect') return void connectAppleMusic(song);
    trackSongPathSelect('youtube', 'fallback');
    void readerPreferenceActions.setSongPath('youtube');
    void playChapterSong({ song, path: 'youtube', storyId, chapterId: chapterKey, source: 'card' });
  };

  return (
    <Sheet visible={visible} onClose={onClose} onClosed={afterClose} palette={palette}>
      <View style={styles.content}>
        <View style={styles.icons}>
          <View style={[styles.art, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="musical-notes-outline" size={24} color={colors.accent} />
          </View>
          {hasBrandBadge('appleMusic') ? (
            <>
              <Ionicons name="link-outline" size={20} color={colors.textSecondary} />
              <BrandBadge path="appleMusic" size="xl" background={colors.background} border={colors.border} />
            </>
          ) : null}
        </View>
        <Text variant="titleSm" color={colors.text} style={styles.title}>{t('reader.appleConnectTitle')}</Text>
        <Text variant="body" color={colors.textSecondary} style={styles.center}>{t('reader.appleConnectBody')}</Text>
        <Text variant="caption" color={colors.textSecondary} style={[styles.center, styles.note]}>
          {t('reader.appleConnectNote')}
        </Text>
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => choose('connect')}
          style={({ pressed }) => [styles.button, { backgroundColor: colors.accent, opacity: pressed ? Motion.pressOpacity : 1 }]}
        >
          <Text variant="bodyStrong" color={colors.onAccent}>{t('reader.appleConnectButton')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => choose('youtube')}
          style={({ pressed }) => [styles.button, { opacity: pressed ? Motion.pressOpacity : 1 }]}
        >
          <Text variant="bodyStrong" color={colors.onAccentSoft}>{t('reader.appleConnectYouTube')}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, alignItems: 'center' },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  art: { width: 56, height: 56, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: Spacing.lg, textAlign: 'center' },
  center: { textAlign: 'center', marginTop: 6 },
  note: { marginTop: Spacing.sm, marginBottom: Spacing.lg },
  actions: { paddingHorizontal: 20, gap: Spacing.sm },
  button: { height: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
