import { Divider, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatCount } from '@/utils/format';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { Post } from '../../types';

const KEYS = ['likes', 'reposts', 'quotes'] as const;

/** "88 beğeni · 6 yeniden paylaşım · 2 alıntı" — sıfır olan sayı gösterilmez. */
export function DetailStats({ counts }: { counts: Post['counts'] }) {
  const { t } = useTranslation();
  const shown = KEYS.filter(key => counts[key] > 0);
  if (!shown.length) return null;
  return (
    <>
      <View style={styles.row}>
        {shown.map(key => (
          <Text key={key} variant="body" tone="textSecondary" style={styles.size}>
            <Text variant="bodyStrong" tone="text" style={styles.size}>{formatCount(counts[key])}</Text>
            {` ${t(`feed.detail.stats.${key}`, { count: counts[key] })}`}
          </Text>
        ))}
      </View>
      <Divider />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.xl, rowGap: Spacing.xs, paddingVertical: Spacing.md },
  size: { fontSize: 14 },
});
