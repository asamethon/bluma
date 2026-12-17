import { Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { Pressable, StyleSheet, View } from 'react-native';
import type { DemoCard } from '../demo/demoCards';
import { shareCardHref } from '../utils/cardSpec';
import { ShareCardView } from './ShareCardView';

/** Kartların ekrandaki hâli: dokun → paylaşım ekranı, "Kutlama" → CelebrationScreen. Liste sabit, en çok sekiz öğe. */
export function ShareCardsDemoGrid({ cards }: { cards: DemoCard[] }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View style={styles.grid}>
      {cards.map(item => (
        <View key={item.label} style={styles.cell}>
          <Text variant="caption" tone="textSecondary">{item.label}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.label} kartını paylaş`}
            onPress={() => router.push(shareCardHref(item.spec))}
            style={[styles.thumb, { borderColor: colors.border }]}
          >
            <ShareCardView spec={item.spec} />
          </Pressable>
          {item.celebrate ? (
            <Button label="Kutlama" size="sm" variant="outline" onPress={() => router.push(shareCardHref(item.spec, 'celebrate'))} />
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  cell: { width: '47%', gap: Spacing.xs },
  // Köşe yuvarlama için; kart oranı sabit olduğundan içerik kırpılmaz.
  thumb: { borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
});
