import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import WebView from 'react-native-webview';
import { prefersHostingSource, recordYouTube } from '../../../../services/song/youtubeDebug';
import { YOUTUBE_WEBVIEW_SETTINGS, attachYouTubePlayer } from '../../../../services/song/youtubePlayer';
import { onYouTubeMessage } from '../../../../services/song/youtubePlayback';
import { YT_PLAYER_HTML, ytPlayerUrl } from '../../../../services/song/ytPlayerHtml';

type Props = { videoId: string | null; width: number; height: number };

/**
 * Gömülü YouTube oynatıcısı: üstünde hiçbir öğe yok, kontroller ve reklam
 * YouTube'un. Sayfa uygulamanın paketinden, Bluma alanı `baseUrl` verilerek
 * yüklenir. Kimlik gelene kadar siyah kutuda bekleme göstergesi.
 *
 * Boyut WebView'ın kapsayıcısına AÇIKÇA verilir: react-native-webview onu
 * `flex: 1` ile sarar; ortalayan bir ebeveynde genişlik 0'a düşüyor, ses
 * çalarken görüntü siyah kalıyordu (iOS görünmeyen videoyu da oynatmıyor).
 */
export function YouTubePlayerView({ videoId, width, height }: Props) {
  if (!videoId) {
    return (
      <View style={[styles.frame, styles.waiting, { width, height }]}>
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }
  const url = ytPlayerUrl(videoId);
  const hosting = prefersHostingSource();
  return (
    <View style={[styles.frame, { width, height }]}>
      <WebView
        ref={attachYouTubePlayer}
        source={hosting ? { uri: url } : { html: YT_PLAYER_HTML, baseUrl: url }}
        containerStyle={{ width, height }}
        style={styles.web}
        {...YOUTUBE_WEBVIEW_SETTINGS}
        scrollEnabled={false}
        bounces={false}
        originWhitelist={['https://*']}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={request => {
          // YouTube logosu / başlık bağlantısı okuyucunun içinde açılmaz: YouTube uygulamasına ya da tarayıcıya gider.
          if (!request.isTopFrame || request.url.startsWith(url) || request.url === 'about:blank') return true;
          void Linking.openURL(request.url);
          return false;
        }}
        onLayout={event => {
          const layout = event.nativeEvent.layout;
          recordYouTube('boyut', `${Math.round(layout.width)}×${Math.round(layout.height)} (istenen ${width}×${height})`);
        }}
        onLoadStart={() => recordYouTube('kaynak', hosting ? `hosting ${url}` : 'uygulama içi HTML')}
        onLoadEnd={event => recordYouTube('yüklendi', event.nativeEvent.loading ? 'sürüyor' : 'tamam')}
        onHttpError={event => recordYouTube('http', String(event.nativeEvent.statusCode))}
        onError={event => recordYouTube('hata', event.nativeEvent.description)}
        onContentProcessDidTerminate={() => recordYouTube('hata', 'WebView içerik süreci kapandı')}
        onMessage={event => onYouTubeMessage(event.nativeEvent.data)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 8, overflow: 'hidden', backgroundColor: '#000' },
  waiting: { alignItems: 'center', justifyContent: 'center' },
  web: { flex: 1, backgroundColor: '#000' },
});
