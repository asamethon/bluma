import { Text } from '@/components/ui';
import { Radius } from '@/constants/theme';
import type { YouTubeArea } from '@/store/slices/readerSongSlice';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { closeYouTube, resumeYouTube, setYouTubeSize } from '../../../../services/song/youtubePlayback';
import type { ReaderColors } from '../../types';
import { AreaButton } from './AreaButton';

type Props = { colors: ReaderColors; area: YouTubeArea; title: string; artist: string };

/**
 * Oynatıcının yanındaki (kompakt) ya da altındaki (geniş) künye ve düğmeler.
 * Arka plandan dönüşte düğmelerin yerinde "Uygulamadan çıkınca durdu" ve "Devam et".
 */
export function YouTubeAreaMeta({ colors, area, title, artist }: Props) {
  const { t } = useTranslation();
  const wide = area.size === 'wide';
  const copy = (
    <View style={wide ? styles.flex : undefined}>
      <Text variant="overline" color={colors.textSecondary}>{t('reader.chapterSong')}</Text>
      <Text variant="subheading" color={colors.text} numberOfLines={wide ? 1 : 2} style={styles.title}>{title}</Text>
      <Text variant="caption" color={colors.textSecondary} numberOfLines={1}>{artist}</Text>
    </View>
  );

  if (area.backgroundStopped) {
    return (
      <View style={styles.column}>
        {copy}
        <Text variant="caption" color={colors.text} style={[styles.stopped, { backgroundColor: colors.surfaceVariant }]}>
          {t('reader.youtubeArea.stopped')}
        </Text>
        <View style={styles.row}>
          <AreaButton colors={colors} tone="accent" icon="play" label={t('reader.youtubeArea.resume')} onPress={resumeYouTube} />
        </View>
      </View>
    );
  }

  const sizeButton = wide
    ? <AreaButton colors={colors} icon="contract-outline" label={t('reader.youtubeArea.shrink')} onPress={() => setYouTubeSize('compact')} />
    : <AreaButton colors={colors} icon="expand-outline" label={t('reader.youtubeArea.expand')} onPress={() => setYouTubeSize('wide')} />;
  const close = <AreaButton colors={colors} icon="close" label={t('reader.youtubeArea.close')} onPress={closeYouTube} />;

  if (wide) {
    return <View style={[styles.row, styles.wideRow]}>{copy}{sizeButton}{close}</View>;
  }
  return (
    <View style={styles.column}>
      {copy}
      <View style={styles.flex} />
      <View style={styles.row}>{sizeButton}{close}</View>
      <Text variant="caption" color={colors.textSecondary} style={styles.hint}>{t('reader.youtubeArea.closeHint')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, minWidth: 0 },
  flex: { flex: 1, minWidth: 0 },
  title: { marginTop: 2 },
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  wideRow: { alignItems: 'center', gap: 10, marginTop: 12 },
  hint: { marginTop: 6, fontSize: 11.5, lineHeight: 16 },
  stopped: { marginTop: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: Radius.sm, overflow: 'hidden' },
});
