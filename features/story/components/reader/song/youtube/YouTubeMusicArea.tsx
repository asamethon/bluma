import { useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { YouTubeArea } from '@/store/slices/readerSongSlice';
import type { ChapterSong } from '@/types';
import { Animated, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useYouTubeBackgroundPause } from '../../../../hooks/useYouTubeBackgroundPause';
import { startYouTube } from '../../../../services/song/youtubePlayback';
import type { ReaderColors } from '../../types';
import { YouTubeAreaMeta } from './YouTubeAreaMeta';
import { YouTubeAreaRow } from './YouTubeAreaRow';
import { YouTubePlayerView } from './YouTubePlayerView';

type Props = {
  colors: ReaderColors;
  /** Bölümün şarkısı: "Tekrar dene" aynı şarkıyı yeniden ister. */
  song: ChapterSong | null;
  animation: Animated.Value;
  safeTop: number;
  chromeHeight: number;
  onHeight: (height: number) => void;
};

/**
 * YouTube müzik alanı (YouTube-Kompakt / YouTube-Genis panoları): üst çubuğun
 * altında sabit, çubuklar gizlenince güvenli alanın hemen altına kayar.
 * Kompakt 200×200 · geniş 16:9 (ekran − 40) · kapalı 60 pt satır.
 */
export function YouTubeMusicArea(props: Props) {
  const area = useAppSelector(state => state.readerSong.youtube);
  if (!area) return null;
  return <AreaFrame {...props} area={area} />;
}

function AreaFrame({ colors, song, animation, safeTop, chromeHeight, onHeight, area }: Props & { area: YouTubeArea }) {
  const { borders } = useTheme();
  const { width } = useWindowDimensions();
  const now = useAppSelector(state => state.readerSong.nowPlaying);
  useYouTubeBackgroundPause();
  const title = now?.trackId === area.trackId ? now.title : song?.title ?? '';
  const artist = now?.trackId === area.trackId ? now.artist : song?.artist ?? '';
  const row = area.size === 'closed' || !['resolving', 'ready'].includes(area.phase);
  const wide = area.size === 'wide';
  const playerWidth = wide ? width - 40 : 200;
  const playerHeight = wide ? Math.round((playerWidth * 9) / 16) : 200;

  return (
    <Animated.View
      onLayout={event => onHeight(event.nativeEvent.layout.height)}
      style={[
        styles.area,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
          borderBottomWidth: borders.hair,
          top: chromeHeight,
          // Çubuk animasyonu native sürücüde: konum `top` değil dönüşümle kayar.
          transform: [{ translateY: animation.interpolate({ inputRange: [0, 1], outputRange: [safeTop - chromeHeight, 0] }) }],
        },
      ]}
    >
      {row ? (
        <YouTubeAreaRow
          colors={colors}
          area={area}
          title={title}
          artist={artist}
          onRetry={() => song && void startYouTube(song)}
        />
      ) : (
        <View style={wide ? styles.wide : styles.compact}>
          <YouTubePlayerView videoId={area.videoId} width={playerWidth} height={playerHeight} />
          <YouTubeAreaMeta colors={colors} area={area} title={title} artist={artist} />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  area: { position: 'absolute', left: 0, right: 0 },
  compact: { flexDirection: 'row', gap: 14, paddingVertical: 16, paddingHorizontal: 20 },
  wide: { paddingVertical: 14, paddingHorizontal: 20 },
});
