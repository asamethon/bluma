import { Button, PageHeader, Screen, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { Stack } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { ScrollView, StyleSheet } from 'react-native';
import { useAmbienceTest } from '../hooks/useAmbienceTest';
import { useMusicTest } from '../hooks/useMusicTest';
import { useSelectionTest } from '../hooks/useSelectionTest';
import { useTestAudioSession } from '../hooks/useTestAudioSession';
import { AuthorDemoPanel } from './AuthorDemoPanel';
import { ReaderDemoPanel } from './ReaderDemoPanel';
import { ScheduleTestPanel } from './ScheduleTestPanel';
import { SelectionOverlay } from './SelectionOverlay';
import { SelectionPanel } from './SelectionPanel';
import { StoryPageFlagsPanel } from './StoryPageFlagsPanel';
import { AmbiencePanel, MusicPanel, WidgetPanel } from './TestPanels';
import { YouTubeDebugPanel } from './YouTubeDebugPanel';
import { YouTubePanel } from './YouTubePanel';
import { TestSection } from './TestSection';
import { ShareCardsDemoPanel } from '@/features/sharecards/components/ShareCardsDemoPanel';

/**
 * Gizli "Native testler" ekranı (yalnız development/preview build).
 * Ayarlar → sürüm satırına 5 kez dokunarak açılır. Metinler bilerek
 * yalnız Türkçe: ekran mağaza sürümünde hiç yok.
 */
export function NativeTestsScreen() {
  const router = useRouter();
  const music = useMusicTest();
  const ambience = useAmbienceTest();
  const selection = useSelectionTest();
  useTestAudioSession();

  const playBoth = () => {
    ambience.play();
    void music.play();
  };

  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title="Native testler" onBack={router.back} />
      <ScrollView contentContainerStyle={styles.content} onScrollBeginDrag={selection.hideOverlay}>
        <Text variant="caption" tone="textSecondary">
          Ses oturumu: okuyucunun oturumu (playback, mixWithOthers, arka planda çalar, kilit ekranı oynatıcısı yok).
        </Text>
        <ReaderDemoPanel />
        <AuthorDemoPanel />
        <StoryPageFlagsPanel />
        <ScheduleTestPanel />
        <SelectionPanel selection={selection} />
        <TestSection title="Birlikte">
          <Button label="İkisini birlikte başlat" icon="play" onPress={playBoth} />
        </TestSection>
        <MusicPanel music={music} />
        <AmbiencePanel ambience={ambience} />
        <YouTubeDebugPanel />
        <YouTubePanel />
        <WidgetPanel />
        <ShareCardsDemoPanel />
        <TestSection title="Gönderi yazma alanı">
          <Text variant="caption" tone="textSecondary">
            Akış kapalıyken de açılır. Yazmayı dene; Paylaş bu build’de Akış servisine ulaşmaz.
          </Text>
          <Button label="Yeni gönderi ekranını aç" icon="create-outline" onPress={() => router.push('/post/compose')} />
        </TestSection>
      </ScrollView>
      <SelectionOverlay selection={selection} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.screenX, gap: Spacing.lg, paddingBottom: 80 },
});
