import { Text } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { SongPlayButton } from '../song/SongPlayButton';
import type { ReaderColors } from '../types';

/** Ses panelinin başında, Bluma'da çalan bölüm şarkısı ve ⏸/▶ (Ses-Paneli panosu). */
export function SoundPanelSong({ colors }: { colors: ReaderColors }) {
  const { t } = useTranslation();
  const now = useAppSelector(state => (state.readerSong.nowPlaying?.path === 'appleMusic' ? state.readerSong.nowPlaying : null));
  if (!now) return null;

  return (
    <View style={[styles.row, { backgroundColor: colors.surface }]}>
      <View style={[styles.art, { backgroundColor: colors.accentSoft }]}>
        <Ionicons name="musical-notes-outline" size={17} color={colors.accent} />
        {now.artworkUrl ? (
          <Image source={{ uri: now.artworkUrl }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
        ) : null}
      </View>
      <View style={styles.copy}>
        <Text variant="overline" color={colors.textSecondary}>{t('reader.chapterSong')}</Text>
        <Text variant="label" color={colors.text} numberOfLines={1}>{`${now.title} · ${now.artist}`}</Text>
      </View>
      <SongPlayButton status={now.status} onPlay={() => {}} size={44} background="transparent" color={colors.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 10, paddingRight: 6, borderRadius: Radius.md, marginTop: 4 },
  art: { width: 40, height: 40, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
});
