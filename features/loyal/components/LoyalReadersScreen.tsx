import { EmptyState, Skeleton, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { Stack } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLoyalReaders } from '../hooks/useLoyalReaders';
import { useStandingCopy } from '../hooks/useStandingCopy';
import { readTimes } from '../utils/standing';
import { LoyalHeader } from './LoyalHeader';
import { LoyalReaderListRow } from './LoyalReaderListRow';
import { LoyalStandingCard } from './LoyalStandingCard';

type Props = { storyId: string; title?: string; authorId?: string };

/**
 * Sadık Okurlar ekranı (Tur 3 "Sadik-Okurlar"): ilk 5 (sıra, "12 bölüm · 2 kez"),
 * rozetin nerede göründüğü, altta senin sıran. 20. sıranın altında sıra yok.
 */
export function LoyalReadersScreen({ storyId, title, authorId }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  // Yetişkin hikâyede sunucu boş liste döner (karar §12-6); ekran boş durumu gösterir.
  const loyal =useLoyalReaders({ id: storyId, authorId, adult: false });
  const copy = useStandingCopy(loyal.standing);
  const meta = (chapters: number, rereads: number) => {
    const times = readTimes(chapters, rereads);
    const base = t('loyal.chapters', { count: chapters });
    return times > 1 ? `${base} · ${t('loyal.times', { count: times })}` : base;
  };
  const empty = !loyal.enabled || (loyal.status !== 'loading' && loyal.readers.length === 0);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <LoyalHeader title={t('loyal.title')} subtitle={title} />
      {empty ? (
        <EmptyState icon="ribbon-outline" title={t('loyal.emptyTitle')} description={t('loyal.emptyBody')} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: bottom + Spacing.xl }}>
          <Text variant="body" tone="textSecondary" style={styles.intro}>{t('loyal.description')}</Text>
          {loyal.readers.length === 0 ? (
            <View style={styles.skeleton}><Skeleton height={260} /></View>
          ) : loyal.readers.map(reader => (
            <LoyalReaderListRow
              key={reader.user.id}
              reader={reader}
              meta={meta(reader.chapters, reader.rereads)}
              divider
            />
          ))}
          {copy.title ? (
            <LoyalStandingCard
              title={copy.title}
              body={copy.body}
              onRead={copy.read ? () => router.push(`/story/${storyId}` as never) : undefined}
            />
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  intro: { marginHorizontal: Spacing.screenX, marginTop: 14, marginBottom: 6 },
  skeleton: { paddingHorizontal: Spacing.screenX },
});
