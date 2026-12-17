import { PageHeader, Screen, SegmentedControl } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { DEMO_CARDS, type DemoCard } from '../demo/demoCards';
import { GLYPH_CARDS } from '../demo/glyphCards';
import type { CardBackground } from '../types';
import { launchCardSpec } from '../utils/launchCard';
import { ShareCardsDemoGrid } from './ShareCardsDemoGrid';
import { ShareCardsExportCheck } from './ShareCardsExportCheck';

type Choice = CardBackground | 'default';
type DataSet = 'sample' | 'glyph';
type ViewMode = 'screen' | 'png';

const pick = <T extends string>(raw: unknown, options: readonly T[], fallback: T): T =>
  (options.includes(raw as T) ? raw as T : fallback);

/**
 * Native testler › Paylaşılabilir kartlar: yedi kart, seçilen zeminde.
 * Veri: tasarım örnekleri ya da "Türkçe sınır" (en büyük rakamlar + uzun
 * Türkçe başlık). Görünüm: ekrandaki kart ya da dışa aktarılan PNG.
 * Rota parametreleri (?set=glyph&bg=night&view=png) başlangıç seçimidir.
 * Metinler bilerek yalnız Türkçe (ekran mağaza sürümünde yok).
 */
export function ShareCardsDemo() {
  const router = useRouter();
  const params = useLocalSearchParams<{ set?: string; bg?: string; view?: string }>();
  const [background, setBackground] = useState<Choice>(() => pick(params.bg, ['default', 'paper', 'night', 'lilac'], 'default'));
  const [dataSet, setDataSet] = useState<DataSet>(() => pick(params.set, ['sample', 'glyph'], 'sample'));
  const [view, setView] = useState<ViewMode>(() => pick(params.view, ['screen', 'png'], 'screen'));
  // Gerçek kapakla lansman: anasayfada yüklü ilk kapaklı hikâye (yakalamada uzak görsel denensin).
  const sample = useAppSelector(state => state.story.stories.find(story => !!story.coverImage));
  const base = dataSet === 'glyph' ? GLYPH_CARDS : DEMO_CARDS;
  const withSample = sample && dataSet === 'sample'
    ? [{ label: 'Lansman · gerçek kapak', spec: launchCardSpec(sample, 'Yazar') }, ...base]
    : base;
  const cards: DemoCard[] = background === 'default'
    ? withSample
    : withSample.map(item => ({ ...item, spec: { ...item.spec, background } }));

  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title="Paylaşılabilir kartlar" onBack={router.back} />
      <ScrollView contentContainerStyle={styles.content}>
        <SegmentedControl
          appearance="solid"
          value={dataSet}
          options={[{ value: 'sample', label: 'Örnek' }, { value: 'glyph', label: 'Türkçe sınır' }]}
          onChange={value => setDataSet(value as DataSet)}
        />
        <SegmentedControl
          appearance="solid"
          value={background}
          options={[
            { value: 'default', label: 'Kartın' },
            { value: 'paper', label: 'Kâğıt' },
            { value: 'night', label: 'Gece' },
            { value: 'lilac', label: 'Mor' },
          ]}
          onChange={value => setBackground(value as Choice)}
        />
        <SegmentedControl
          appearance="solid"
          value={view}
          options={[{ value: 'screen', label: 'Ekran' }, { value: 'png', label: 'PNG' }]}
          onChange={value => setView(value as ViewMode)}
        />
        {view === 'png'
          ? <ShareCardsExportCheck key={`${dataSet}-${background}`} cards={cards} />
          : <ShareCardsDemoGrid cards={cards} />}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.screenX, gap: Spacing.lg, paddingBottom: 80 },
});
