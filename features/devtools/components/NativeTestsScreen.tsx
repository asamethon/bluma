import { Button, PageHeader, Screen, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { Stack, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { useAmbienceTest } from '../hooks/useAmbienceTest';
import { useMusicTest } from '../hooks/useMusicTest';
import { useTestAudioSession } from '../hooks/useTestAudioSession';
import { AmbiencePanel, MusicPanel, WidgetPanel } from './TestPanels';
import { TestSection } from './TestSection';

/**
 * Gizli "Native testler" ekranı (yalnız development/preview build).
 * Ayarlar → sürüm satırına 5 kez dokunarak açılır. Metinler bilerek
 * yalnız Türkçe: ekran mağaza sürümünde hiç yok.
 */
export function NativeTestsScreen() {
  const router = useRouter();
  const music = useMusicTest();
  const ambience = useAmbienceTest();
  useTestAudioSession(ambience.lockScreen);

  const playBoth = () => {
    ambience.play();
    void music.play();
  };

  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title="Native testler" onBack={router.back} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="caption" tone="textSecondary">
          Ses oturumu: playback, arka planda çalar. Uygulamayı arka plana alıp kilit ekranını deneyebilirsin.
        </Text>
        <TestSection title="Birlikte">
          <Button label="İkisini birlikte başlat" icon="play" onPress={playBoth} />
        </TestSection>
        <MusicPanel music={music} />
        <AmbiencePanel ambience={ambience} />
        <WidgetPanel />
        <TestSection title="Gönderi yazma alanı">
          <Text variant="caption" tone="textSecondary">
            Akış kapalıyken de açılır. Yazmayı dene; Paylaş bu build’de Akış servisine ulaşmaz.
          </Text>
          <Button label="Yeni gönderi ekranını aç" icon="create-outline" onPress={() => router.push('/post/compose')} />
        </TestSection>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.screenX, gap: Spacing.lg, paddingBottom: 80 },
});
