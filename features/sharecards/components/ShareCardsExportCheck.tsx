import { Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { logger } from '@/utils/logger';
import { Image } from 'expo-image';
import { createRef, useState, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import ViewShot, { type ViewShotRef } from 'react-native-view-shot';
import type { DemoCard } from '../demo/demoCards';
import { CARD_EXPORT_WIDTH, captureCard } from '../services/captureCard';
import { ShareCardView } from './ShareCardView';

const nextFrames = (count: number) => new Promise<void>(resolve => {
  const step = (left: number) => (left <= 0 ? resolve() : requestAnimationFrame(() => step(left - 1)));
  step(count);
});

/**
 * Native testler: kartları paylaşımdaki yolla (ekran dışı 540 nokta → 1080 ×
 * 1920 PNG) dışa aktarır ve ekrandaki önizleme yerine PNG'leri gösterir.
 * view-shot çıktısı ekrandakinden farklı kesebildiği için ayrı kontrol.
 * Dosya yolları günlüğe yazılır (simülatörden/emülatörden çekmek için).
 */
export function ShareCardsExportCheck({ cards }: { cards: DemoCard[] }) {
  const { colors } = useTheme();
  const [shots, setShots] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  // Her kartın ekran dışı kopyasına imperative tutamaç (kart listesi sabit).
  const [refs] = useState(() => new Map<string, RefObject<ViewShotRef | null>>());
  const refOf = (label: string) => {
    if (!refs.has(label)) refs.set(label, createRef<ViewShotRef>());
    return refs.get(label)!;
  };

  const exportAll = async () => {
    setBusy(true);
    try {
      await nextFrames(4);
      const next: Record<string, string> = {};
      for (const item of cards) {
        next[item.label] = await captureCard(refOf(item.label), 'story');
        logger.info(`[kart-png] ${item.label} → ${next[item.label]}`);
      }
      setShots(next);
    } catch (error) {
      logger.error('Kart PNG dışa aktarılamadı', error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <Button label="PNG'leri üret (1080 × 1920)" icon="download-outline" loading={busy} onPress={exportAll} />
      <View style={styles.grid}>
        {cards.map(item => (
          <View key={item.label} style={styles.cell}>
            <Text variant="caption" tone="textSecondary">{item.label} · PNG</Text>
            <View style={[styles.thumb, { borderColor: colors.border }]}>
              {shots[item.label] ? (
                <Image source={{ uri: shots[item.label] }} style={styles.image} contentFit="contain" cachePolicy="none" />
              ) : null}
            </View>
          </View>
        ))}
      </View>
      <View style={styles.captureHost} pointerEvents="none">
        {cards.map(item => (
          <ViewShot key={item.label} ref={refOf(item.label)} style={styles.capture}>
            <ShareCardView spec={item.spec} />
          </ViewShot>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  cell: { width: '47%', gap: Spacing.xs },
  thumb: { borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', aspectRatio: 9 / 16 },
  image: { width: '100%', height: '100%' },
  captureHost: { position: 'absolute', top: 0, left: -CARD_EXPORT_WIDTH * 2 },
  capture: { width: CARD_EXPORT_WIDTH },
});
