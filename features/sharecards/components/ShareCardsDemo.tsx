import { Button, PageHeader, Screen, SegmentedControl, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { DEMO_CARDS } from '../demo/demoCards';
import type { CardBackground } from '../types';
import { shareCardHref } from '../utils/cardSpec';
import { launchCardSpec } from '../utils/launchCard';
import { useAppSelector } from '@/store/hooks';
import { ShareCardView } from './ShareCardView';

type Choice = CardBackground | 'default';

/**
 * Native testler › Paylaşılabilir kartlar: yedi kart, seçilen zeminde.
 * Karta dokun → paylaşım ekranı; "Kutlama" → CelebrationScreen. Metinler
 * bilerek yalnız Türkçe (ekran mağaza sürümünde yok). Liste sabit yedi öğe.
 */
export function ShareCardsDemo() {
  const router = useRouter();
  const { colors } = useTheme();
  const [background, setBackground] = useState<Choice>('default');
  // Gerçek kapakla lansman: anasayfada yüklü ilk kapaklı hikâye (yakalamada uzak görsel denensin).
  const sample = useAppSelector(state => state.story.stories.find(story => !!story.coverImage));
  const cards = sample
    ? [{ label: 'Lansman · gerçek kapak', spec: launchCardSpec(sample, 'Yazar') }, ...DEMO_CARDS]
    : DEMO_CARDS;
  const withBackground = <T extends object>(spec: T): T =>
    (background === 'default' ? spec : { ...spec, background });

  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title="Paylaşılabilir kartlar" onBack={router.back} />
      <ScrollView contentContainerStyle={styles.content}>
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
        <View style={styles.grid}>
          {cards.map((item: (typeof DEMO_CARDS)[number]) => (
            <View key={item.label} style={styles.cell}>
              <Text variant="caption" tone="textSecondary">{item.label}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.label} kartını paylaş`}
                onPress={() => router.push(shareCardHref(withBackground(item.spec)))}
                style={[styles.thumb, { borderColor: colors.border }]}
              >
                <ShareCardView spec={withBackground(item.spec)} />
              </Pressable>
              {item.celebrate ? (
                <Button
                  label="Kutlama"
                  size="sm"
                  variant="outline"
                  onPress={() => router.push(shareCardHref(withBackground(item.spec), 'celebrate'))}
                />
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.screenX, gap: Spacing.lg, paddingBottom: 80 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  cell: { width: '47%', gap: Spacing.xs },
  thumb: { borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
});
