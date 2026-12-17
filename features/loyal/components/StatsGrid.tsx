import { Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

type Props = { reads: number; readers: number | null; comments: number };

/**
 * Okunma · Farklı okur · Yorum. Tasarımdaki "+86 Takipçi · bu hikâyeden" hücresi
 * yok: takip hikâyeyle ilişkilendirilmiyor (plan §6.5).
 */
export function StatsGrid({ reads, readers, comments }: Props) {
  const { t, i18n } = useTranslation();
  const number = (value: number | null) => (value == null ? '–' : value.toLocaleString(i18n.language));
  const cells = [
    { key: 'reads', value: number(reads), label: t('loyal.stats.reads') },
    { key: 'readers', value: number(readers), label: t('loyal.stats.readers') },
    { key: 'comments', value: number(comments), label: t('loyal.stats.comments') },
  ];
  return (
    <View style={styles.grid}>
      {cells.map(cell => (
        <View key={cell.key} style={styles.cell} testID={`stats-${cell.key}`}>
          <Text variant="titleSm">{cell.value}</Text>
          <Text variant="overline" tone="textSecondary">{cell.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.lg, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg },
  cell: { width: '50%', gap: 2 },
});
