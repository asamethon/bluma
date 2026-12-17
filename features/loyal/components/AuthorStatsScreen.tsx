import { EmptyState, Skeleton } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthorStats } from '../hooks/useAuthorStats';
import { AuthorLoyalSection } from './AuthorLoyalSection';
import { LoyalHeader } from './LoyalHeader';
import { StatsGrid } from './StatsGrid';

/**
 * Yazar istatistikleri (Tur 3 "Yazar-Istatistik"): Okunma · Farklı okur · Yorum
 * ve Sadık okurların. Yalnız hikâyenin yazarına; Stüdyo'daki hikâye menüsünden.
 */
export function AuthorStatsScreen({ storyId }: { storyId: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const userId = useAppSelector(state => state.auth.user?.id);
  const stats = useAuthorStats(storyId);
  const story = stats.story;
  const mine = !!story && !!userId && story.authorId === userId;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <LoyalHeader title={t('loyal.stats.title')} subtitle={story?.title} />
      {stats.status === 'loading' ? (
        <View style={styles.loading}><Skeleton height={120} /><Skeleton height={260} /></View>
      ) : !mine || !story ? (
        <EmptyState icon="stats-chart-outline" title={t('loyal.stats.unavailable')} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: bottom + Spacing.xl }}>
          <StatsGrid reads={story.viewsCount || 0} readers={stats.readers} comments={story.commentsCount || 0} />
          <AuthorLoyalSection
            story={{ id: story.id, title: story.title, authorId: story.authorId, adult: story.targetAudience === 'adult' }}
          />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { padding: Spacing.screenX, gap: Spacing.lg },
});
