import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { StyleSheet, View } from 'react-native';
import type { ReaderExtras } from '../../hooks/useReaderExtras';
import type { ReaderColors } from './types';

const dateLabel = (ms: number) => new Date(ms).toLocaleString('tr-TR', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});

/**
 * Yer tutucu (PR 3.2): okuyucu ek verisinin geldiğini gösterir. Yalnız demo
 * verisi açıkken (iç build) görünür. Şarkı, ruh hali, anket ve bölüm yorum
 * sayısı artık gerçek bileşenlerde (PR 3.5, 3.6, 3.12); planın yerini geri
 * sayım (3.13) alacak.
 */
export function ReaderExtrasPreview({ data, colors }: { data: ReaderExtras; colors: ReaderColors }) {
  const { borders } = useTheme();
  if (!data.demo) return null;
  const { nextChapter, stats } = data;
  const markers = stats ? Object.values(stats.paragraphCounts) : [];
  const lines = [
    ['Sonraki bölüm', nextChapter
      ? `Bölüm ${nextChapter.number} · ${dateLabel(nextChapter.publishAt)}${nextChapter.premiere ? ' · prömiyer' : ''}`
      : 'plan yok'],
    ['Paragraf yorumları', markers.length ? `${markers.length} paragraf (${markers.join(', ')})` : 'yok'],
  ] as const;

  return (
    <View style={[styles.box, { borderColor: colors.border, borderWidth: borders.hair }]}>
      <Text variant="overline" color={colors.textSecondary}>Okuyucu demo verisi</Text>
      {lines.map(([label, value]) => (
        <View key={label} style={styles.line}>
          <Text variant="caption" color={colors.textSecondary}>{label}</Text>
          <Text variant="caption" color={colors.text} style={styles.value}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: Radius.md, borderStyle: 'dashed', padding: Spacing.md, gap: Spacing.xs, marginBottom: Spacing.lg },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  value: { flexShrink: 1, textAlign: 'right' },
});
