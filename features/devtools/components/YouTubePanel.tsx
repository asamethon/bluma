import { Button, Text } from '@/components/ui';
import { StyleSheet } from 'react-native';
import WebView from 'react-native-webview';
import { YOUTUBE_TEST_HTML, useYouTubeTest } from '../hooks/useYouTubeTest';
import { ButtonRow, StatusLine, TestSection } from './TestSection';

const BLUMA_ORIGIN = 'https://bluma-dc10e.web.app';

/** YouTube IFrame oynatıcısı (200×200, üstünde öğe yok); arka plana geçişte duraklar. */
export function YouTubePanel() {
  const youtube = useYouTubeTest();
  return (
    <TestSection title="YouTube oynatıcı">
      <StatusLine label="Durum" value={youtube.status} />
      <WebView
        ref={youtube.webViewRef}
        source={{ html: YOUTUBE_TEST_HTML, baseUrl: BLUMA_ORIGIN }}
        style={styles.player}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction
        scrollEnabled={false}
        onMessage={event => youtube.onMessage(event.nativeEvent.data)}
      />
      <Text variant="caption" tone="textSecondary">
        Videoya dokunarak başlat; ambiyans ve Apple Music açıkken üçü birlikte çalmalı. Arka plana al: video durmalı.
      </Text>
      {youtube.pausedByBackground ? (
        <ButtonRow>
          <Button label="Devam et" size="sm" icon="play" onPress={youtube.resume} />
        </ButtonRow>
      ) : null}
    </TestSection>
  );
}

const styles = StyleSheet.create({
  player: { width: 200, height: 200, alignSelf: 'center', backgroundColor: '#000' },
});
