import { Text } from '@/components/ui';
import type { ChapterSong } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { trackYouTubeArea } from '../../../../services/readerEvents';
import { openInAppleMusic } from '../../../../services/song/appleMusicLink';
import { openInSpotify } from '../../../../services/song/spotifyLink';
import { dismissYouTube } from '../../../../services/song/youtubePlayback';
import type { ReaderColors } from '../../types';
import { AreaButton } from './AreaButton';

type Props = { colors: ReaderColors; song: Pick<ChapterSong, 'title' | 'artist' | 'appleMusicUrl'> };

/**
 * Şarkı YouTube'da yok ya da hiçbir aday burada çalınamıyor (gömme kapalı,
 * bölge): sessiz bir düğme yerine açık yedek — şarkıyı Spotify'da ya da Apple
 * Music'te aç. Apple Music bağlantısı abonelik ya da MusicKit istemez.
 */
export function YouTubeFallback({ colors, song }: Props) {
  const { t } = useTranslation();
  const spotify = () => {
    trackYouTubeArea({ action: 'fallback', result: 'spotify' });
    void openInSpotify(song);
  };
  const apple = () => {
    trackYouTubeArea({ action: 'fallback', result: 'apple_music' });
    void openInAppleMusic(song);
  };
  return (
    <View style={styles.box} testID="youtube-fallback">
      <View style={styles.head}>
        <Ionicons name="musical-notes-outline" size={18} color={colors.textSecondary} />
        <View style={styles.flex}>
          <Text variant="label" color={colors.text}>{t('reader.youtubeArea.cantPlayHere')}</Text>
          <Text variant="caption" color={colors.textSecondary} numberOfLines={1}>{song.title} · {song.artist}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('reader.youtubeArea.dismiss')} hitSlop={10}
          onPress={dismissYouTube} style={styles.dismiss}>
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
      <View style={styles.actions}>
        <AreaButton colors={colors} tone="soft" icon="open-outline" label={t('reader.youtubeArea.openSpotify')} onPress={spotify} />
        <AreaButton colors={colors} tone="soft" icon="open-outline" label={t('reader.youtubeArea.openAppleMusic')} onPress={apple} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { paddingVertical: 14, paddingLeft: 20, paddingRight: 12, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 28 },
  dismiss: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
