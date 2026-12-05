import { Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useFlag } from '@/features/flags/hooks/useFlag';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useTrending } from '../../hooks/useTrending';
import { TrendRow } from './TrendRow';

/** Aramanın boş hâlinde Gündem: son 24 saatin etiketleri (Akış bayrağı açıksa). */
export function TrendingSection() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const enabled = useFlag('feed');
  const { items } = useTrending(enabled);
  if (!enabled || items.length === 0) return null;

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text variant="heading" style={styles.title}>{t('feed.trending.title')}</Text>
        <Text variant="label" color={colors.primaryDark}>{t('feed.trending.window')}</Text>
      </View>
      {items.map((item, index) => <TrendRow key={item.tag} item={item} rank={index + 1} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: Spacing.xl },
  head: {
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenX, marginBottom: Spacing.xs,
  },
  title: { fontSize: 22 },
});
