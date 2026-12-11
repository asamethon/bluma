import { Button, Text } from '@/components/ui';
import { useRouter } from 'expo-router';
import { TestSection } from '@/features/devtools/components/TestSection';
import { ShareCardsFlagToggle } from './ShareCardsFlagToggle';

/** Native testler girişi: kart ailesi ve kutlama ekranı (shareCards bayrağından bağımsız). */
export function ShareCardsDemoPanel() {
  const router = useRouter();
  return (
    <TestSection title="Paylaşılabilir kartlar">
      <Text variant="caption" tone="textSecondary">
        Yedi kart, üç zemin; karta dokun → paylaşım ekranı, “Kutlama” → CelebrationScreen. “Türkçe sınır” en büyük rakamlar ve uzun başlıkla kesilmeyi, “PNG” dışa aktarılan 1080 × 1920 görseli gösterir.
      </Text>
      <ShareCardsFlagToggle />
      <Button label="Kartları aç" icon="albums-outline" onPress={() => router.push('/dev/share-cards')} />
    </TestSection>
  );
}
