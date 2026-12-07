import { Text } from '@/components/ui';
import type { YouTubeArea } from '@/store/slices/readerSongSlice';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { dismissYouTube, resumeYouTube } from '../../../../services/song/youtubePlayback';
import type { ReaderColors } from '../../types';
import { AreaButton } from './AreaButton';

type Props = { colors: ReaderColors; area: YouTubeArea; title: string; artist: string; onRetry: () => void };

/**
 * 60 pt satır: kapalı alan ("Gece Treni · Kuzey Sesi" + Çal) ya da eşleşme
 * çıkmadıysa tek satır açıklama (sırada, bulunamadı, hata) ve ×.
 */
export function YouTubeAreaRow({ colors, area, title, artist, onRetry }: Props) {
  const { t } = useTranslation();
  if (area.size === 'closed' && area.phase === 'ready') {
    return (
      <View style={styles.row}>
        <Ionicons name="musical-notes-outline" size={18} color={colors.textSecondary} />
        <Text variant="label" color={colors.text} numberOfLines={1} style={styles.flex}>
          {title} <Text variant="caption" color={colors.textSecondary}>· {artist}</Text>
        </Text>
        <AreaButton colors={colors} tone="soft" icon="play" label={t('reader.youtubeArea.play')} onPress={resumeYouTube} />
      </View>
    );
  }
  const retry = area.phase === 'error';
  return (
    <View style={styles.row}>
      <Ionicons name="logo-youtube" size={18} color={colors.textSecondary} />
      <Text variant="caption" color={colors.text} numberOfLines={2} style={styles.flex}>
        {t(`reader.youtubeArea.${area.phase}`)}
      </Text>
      {retry ? (
        <AreaButton colors={colors} tone="soft" icon="refresh" label={t('reader.youtubeArea.retry')} onPress={onRetry} />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('reader.youtubeArea.dismiss')}
        hitSlop={10}
        onPress={dismissYouTube}
        style={styles.dismiss}
      >
        <Ionicons name="close" size={18} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 20, paddingRight: 12 },
  flex: { flex: 1, minWidth: 0 },
  dismiss: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
