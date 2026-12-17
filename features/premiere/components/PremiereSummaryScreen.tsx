import { Button, EmptyState, IconButton, Skeleton, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePremiereSummary } from '../hooks/usePremiereSummary';
import { clock } from '../utils/format';
import { labelFromParams, type RoomParams } from '../utils/routes';
import { SummaryFirstReaders, SummaryMoment, SummaryPoll } from './SummarySections';
import { SummaryStats } from './SummaryStats';

/** Prömiyer özeti (#51, yazara): yükleniyor · dolu. "Paylaş" (sağ üst) Akış'ta teşekkür taslağı. */
export default function PremiereSummaryScreen() {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const params = useLocalSearchParams<RoomParams>();
  const chapterId = params.chapterId ?? '';
  const label = labelFromParams(params);
  const summary = usePremiereSummary(chapterId, label);
  const data = summary.data;
  const subtitle = [
    label.storyTitle,
    label.chapterNumber ? t('premiere.summary.chapter', { number: label.chapterNumber }) : null,
    data ? clock(data.startsAt, i18n.language) : null,
  ].filter(Boolean).join(' · ');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.header, { paddingTop: top + Spacing.xs, borderBottomColor: colors.divider }]}>
        <IconButton icon="chevron-back" variant="outline" size={38} onPress={back} accessibilityLabel={t('common.back')} />
        <View style={styles.flex}>
          <Text variant="heading" numberOfLines={1}>{t('premiere.summary.title')}</Text>
          {subtitle ? <Text variant="caption" tone="textSecondary" numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        <IconButton
          icon="share-outline"
          variant="outline"
          size={38}
          disabled={!data}
          onPress={summary.thank}
          accessibilityLabel={t('premiere.summary.thank')}
        />
      </View>
      {data ? (
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: bottom + Spacing.xl }]}>
          {!data.final ? <Text variant="caption" tone="textSecondary">{t('premiere.summary.live')}</Text> : null}
          <SummaryStats summary={data} moment={summary.moment} />
          <SummaryMoment moment={summary.moment?.top ?? null} />
          <SummaryPoll storyId={summary.storyId} chapterId={chapterId} />
          <SummaryFirstReaders firstReaders={data.firstReaders} />
          <Button label={t('premiere.summary.thank')} icon="create-outline" onPress={summary.thank} fullWidth />
        </ScrollView>
      ) : summary.status === 'error' ? (
        <EmptyState icon="stats-chart-outline" title={t('premiere.error.title')} description={t('premiere.summary.failed')} />
      ) : (
        <View style={styles.body} accessibilityLabel={t('premiere.summary.loading')}>
          <Skeleton height={120} />
          <Skeleton height={90} />
          <Skeleton height={140} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { padding: Spacing.screenX, gap: Spacing.section },
});
