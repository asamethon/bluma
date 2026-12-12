import { ContentMaxWidth, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { YouTubeArea } from '@/store/slices/readerSongSlice';
import type { ChapterSong } from '@/types';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useYouTubeBackgroundPause } from '../../../../hooks/useYouTubeBackgroundPause';
import { startYouTube } from '../../../../services/song/youtubePlayback';
import type { ReaderColors } from '../../types';
import { YouTubeAreaMeta } from './YouTubeAreaMeta';
import { YouTubeAreaRow } from './YouTubeAreaRow';
import { YouTubeFallback } from './YouTubeFallback';
import { YouTubePlayerView } from './YouTubePlayerView';

type Props = {
  colors: ReaderColors;
  /** Bölümün şarkısı: "Tekrar dene" aynı şarkıyı yeniden ister. */
  song: ChapterSong | null;
  /** Alanın içerikteki yeri ve boyu (okuyucu üst boşluğuna göre `y`). */
  onFrame: (y: number, height: number) => void;
};

/** Okuma sütununun genişliği: geniş ekranda metin 680 pt'de durur (readerStyles.wideBody). */
const columnWidth = (screen: number) => (screen > ContentMaxWidth.content ? 680 : screen);

/**
 * YouTube müzik alanı (YouTube-Kompakt / YouTube-Genis panoları): bölümün
 * başında, şarkı kartının altında, metinle birlikte kayar — web sayfasındaki
 * gömülü video gibi. Kenardan kenara bant; kompakt 200×200 · geniş 16:9
 * (sütun − 40) · kapalı 60 pt satır. Ekrandan çıkınca MusicBar onun yerini tutar.
 */
export function YouTubeMusicArea(props: Props) {
  const area = useAppSelector(state => state.readerSong.youtube);
  if (!area) return null;
  return <AreaFrame {...props} area={area} />;
}

function AreaFrame({ colors, song, onFrame, area }: Props & { area: YouTubeArea }) {
  const { borders } = useTheme();
  const { width } = useWindowDimensions();
  const now = useAppSelector(state => state.readerSong.nowPlaying);
  useYouTubeBackgroundPause();
  const title = now?.trackId === area.trackId ? now.title : song?.title ?? '';
  const artist = now?.trackId === area.trackId ? now.artist : song?.artist ?? '';
  // Şarkı YouTube'da yok ya da burada çalınamıyor: Spotify / Apple Music yedeği.
  const fallback = area.phase === 'unplayable' || area.phase === 'no_match';
  const row = area.size === 'closed' || !['resolving', 'ready'].includes(area.phase);
  const wide = area.size === 'wide';
  const playerWidth = wide ? columnWidth(width) - 40 : 200;
  const playerHeight = wide ? Math.round((playerWidth * 9) / 16) : 200;

  return (
    <View
      onLayout={event => onFrame(event.nativeEvent.layout.y, event.nativeEvent.layout.height)}
      style={[
        styles.area,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderTopWidth: borders.hair,
          borderBottomWidth: borders.hair,
        },
      ]}
    >
      {fallback ? (
        <YouTubeFallback colors={colors} song={song ?? { title, artist, appleMusicUrl: null }} />
      ) : row ? (
        <YouTubeAreaRow
          colors={colors}
          area={area}
          title={title}
          artist={artist}
          onRetry={() => song && void startYouTube(song)}
        />
      ) : (
        <View style={wide ? styles.wide : styles.compact}>
          {/* Sıradaki adaya geçilince (çalınamayan video) oynatıcı yeni videoyla baştan kurulur. */}
          <YouTubePlayerView key={area.videoId ?? '-'} videoId={area.videoId} width={playerWidth} height={playerHeight} />
          <YouTubeAreaMeta colors={colors} area={area} title={title} artist={artist} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Okuma sütununun yatay boşluğunu (Spacing.xxl) taşar: kenardan kenara bant.
  area: { marginHorizontal: -Spacing.xxl, marginBottom: Spacing.md },
  compact: { flexDirection: 'row', gap: 14, paddingVertical: 16, paddingHorizontal: 20 },
  wide: { paddingVertical: 14, paddingHorizontal: 20 },
});
