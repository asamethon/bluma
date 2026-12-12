import { Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { PremiereMoment, PremiereSummary } from '../types';

type Props = { summary: PremiereSummary; moment: PremiereMoment | null };

/** Dört sayı: ilk saatte okur, sohbet mesajı, yorum (Firestore), Hatırlatan geldi. */
export function SummaryStats({ summary, moment }: Props) {
  const { t, i18n } = useTranslation();
  const number = (value: number) => value.toLocaleString(i18n.language);
  const cells = [
    { value: number(summary.finishedInWindow), label: t('premiere.summary.readers') },
    { value: number(summary.messages), label: t('premiere.summary.messages') },
    { value: moment ? number(moment.comments) : '–', label: t('premiere.summary.comments') },
    {
      value: summary.reminded ? `${number(summary.remindedCame)}/${number(summary.reminded)}` : '–',
      label: t('premiere.summary.reminded'),
    },
  ];

  return (
    <View style={styles.grid}>
      {cells.map(cell => (
        <View key={cell.label} style={styles.cell}>
          <Text variant="titleSm">{cell.value}</Text>
          <Text variant="overline" tone="textSecondary">{cell.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.xl },
  cell: { width: '50%', gap: 2 },
});
