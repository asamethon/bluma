import { Button, Chip, Text } from '@/components/ui';
import { Fonts, Spacing } from '@/constants/theme';
import { YOUTUBE_WEBVIEW_SETTINGS } from '@/features/story/services/song/youtubePlayer';
import { StyleSheet, View } from 'react-native';
import { useYouTubeDebug } from '../hooks/useYouTubeDebug';
import { ButtonRow, StatusLine, TestSection } from './TestSection';

const yesNo = (value: boolean) => (value ? 'evet' : 'hayır');

/**
 * Okuyucudaki YouTube oynatıcısının tanısı (yalnız development/preview).
 * Okuyucuda şarkıyı çal, buraya gel: iletiler, WebView'ın gerçek boyutu,
 * kaynak ve sayfadan alınan tanı (iframe boyu, görünürlük, ortadaki öğe).
 * Safari → Geliştir menüsünden WebView de incelenebilir.
 */
export function YouTubeDebugPanel() {
  const debug = useYouTubeDebug();
  return (
    <TestSection title="YouTube hata ayıklama">
      <StatusLine label="Okuyucu oynatıcısı takılı" value={yesNo(debug.attached)} />
      <StatusLine label="allowsInlineMediaPlayback" value={yesNo(YOUTUBE_WEBVIEW_SETTINGS.allowsInlineMediaPlayback)} />
      <StatusLine label="mediaPlaybackRequiresUserAction" value={yesNo(YOUTUBE_WEBVIEW_SETTINGS.mediaPlaybackRequiresUserAction)} />
      <StatusLine label="allowsFullscreenVideo" value={yesNo(YOUTUBE_WEBVIEW_SETTINGS.allowsFullscreenVideo)} />
      <StatusLine label="webviewDebuggingEnabled" value={yesNo(YOUTUBE_WEBVIEW_SETTINGS.webviewDebuggingEnabled)} />
      <StatusLine label="playsinline (sayfa)" value="1" />
      <StatusLine label="opacity / renderToHardwareTexture" value="verilmedi (varsayılan)" />
      <Text variant="label">Sayfa kaynağı (sonraki açılışta)</Text>
      <View style={styles.chips}>
        <Chip label="Uygulama içi" active={!debug.hosting} onPress={() => debug.setHosting(false)} />
        <Chip label="Hosting" active={debug.hosting} onPress={() => debug.setHosting(true)} />
      </View>
      <ButtonRow>
        <Button label="Tanı al" size="sm" icon="pulse" onPress={debug.requestDiag} />
        <Button label="Temizle" size="sm" variant="secondary" onPress={debug.clear} />
      </ButtonRow>
      <Text variant="label">Son tanı</Text>
      <Text variant="caption" style={styles.mono} selectable>{debug.diag ?? '—'}</Text>
      <Text variant="label">İletiler (yeniden eskiye)</Text>
      <Text variant="caption" style={styles.mono} selectable>{debug.log || '—'}</Text>
    </TestSection>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: Spacing.sm },
  mono: { fontFamily: Fonts.mono, fontSize: 10.5, lineHeight: 14 },
});
