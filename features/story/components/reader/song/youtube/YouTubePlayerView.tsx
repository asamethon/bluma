import { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import WebView from 'react-native-webview';
import { attachYouTubePlayer } from '../../../../services/song/youtubePlayer';
import { onYouTubeMessage } from '../../../../services/song/youtubePlayback';
import { YT_PLAYER_HTML, ytPlayerUrl } from '../../../../services/song/ytPlayerHtml';

type Props = { videoId: string | null; width: number; height: number };

/**
 * Gömülü YouTube oynatıcısı: üstünde hiçbir öğe yok, kontroller ve reklam
 * YouTube'un. Sayfa Hosting'den açılır; yoksa (HTTP hatası) aynı HTML Bluma
 * alanıyla yüklenir. Kimlik gelene kadar siyah kutuda bekleme göstergesi.
 */
export function YouTubePlayerView({ videoId, width, height }: Props) {
  const [inline, setInline] = useState(false);
  if (!videoId) {
    return (
      <View style={[styles.frame, { width, height }]}>
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }
  const url = ytPlayerUrl(videoId);
  return (
    <View style={[styles.frame, { width, height }]}>
      <WebView
        ref={attachYouTubePlayer}
        source={inline ? { html: YT_PLAYER_HTML, baseUrl: url } : { uri: url }}
        style={styles.web}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsFullscreenVideo={false}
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
        onHttpError={event => {
          if (!inline && event.nativeEvent.statusCode >= 400) setInline(true);
        }}
        onMessage={event => onYouTubeMessage(event.nativeEvent.data)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 8, overflow: 'hidden', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  web: { flex: 1, alignSelf: 'stretch', backgroundColor: '#000' },
});
