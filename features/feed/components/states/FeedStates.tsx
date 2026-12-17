import { Button, Divider, EmptyState, Skeleton, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { useAuthorSuggestions } from '../../hooks/useAuthorSuggestions';
import { SuggestedAuthors } from './SuggestedAuthors';
import { StyleSheet, View } from 'react-native';

/** Tasarımdaki üç satır: düz metin, metin + görsel, düz metin (satır genişlikleri %). */
const SKELETON_ROWS: { lines: `${number}%`[]; media: boolean }[] = [
  { lines: ['38%', '92%', '70%'], media: false },
  { lines: ['38%', '95%', '86%', '40%'], media: true },
  { lines: ['38%', '92%', '70%'], media: false },
];

/** İskelet: başlık ve sekmeler gerçek, yalnız liste iskelet. Parıltı yok, sabit ton. */
export function FeedSkeleton() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SKELETON_ROWS.map((row, index) => (
        <View key={index}>
          <View style={styles.skeletonRow}>
            <Skeleton width={40} height={40} radius={20} />
            <View style={styles.skeletonCopy}>
              {row.lines.map((width, line) => <Skeleton key={line} width={width} height={12} />)}
              {row.media ? <Skeleton width="100%" height={150} radius={16} style={styles.skeletonMedia} /> : null}
              <View style={styles.skeletonActions}>
                {[0, 1, 2, 3].map(action => <Skeleton key={action} width={22} height={12} />)}
              </View>
            </View>
          </View>
          <Divider />
        </View>
      ))}
    </View>
  );
}

/** Hata: ne oldu + ne yapılır; ikincil aksiyon okumaya kaçış (Kitaplık). */
export function FeedError({ onRetry }: { onRetry: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <EmptyState
      icon="cloud-offline-outline"
      tone={colors.textSecondary}
      title={t('feed.error.title')}
      description={t('feed.error.body')}
    >
      <View style={styles.errorActions}>
        <Button label={t('feed.error.retry')} icon="refresh" onPress={onRetry} />
        <Button label={t('feed.error.library')} variant="outline" onPress={() => router.push('/library')} />
      </View>
    </EmptyState>
  );
}

/** Takip boş: suçlamaz, davet eder; altında zevke uygun yazarlar. Misafirde aynı yer giriş kapısıdır. */
export function FollowingEmpty({ guest }: { guest: boolean }) {
  const { t } = useTranslation();
  const { startAuth } = useGuestGate();
  if (guest) {
    return (
      <EmptyState
        icon="people-outline"
        title={t('feed.guestFollowing.title')}
        description={t('feed.guestFollowing.body')}
        actionLabel={t('feed.guestFollowing.action')}
        onAction={() => startAuth('signup')}
      />
    );
  }
  return <MemberFollowingEmpty />;
}

function MemberFollowingEmpty() {
  const { t } = useTranslation();
  const router = useRouter();
  const authors = useAuthorSuggestions();
  // Önerilecek yazar yoksa keşfe giden tek düğme kalır.
  const fallback = authors.length ? {} : { actionLabel: t('feed.followingEmpty.action'), onAction: () => router.push('/find') };
  return (
    <View>
      <EmptyState
        icon="people-outline"
        title={t('feed.followingEmpty.title')}
        description={t('feed.followingEmpty.body')}
        style={styles.followingEmpty}
        {...fallback}
      />
      {authors.length ? <SuggestedAuthors authors={authors} /> : null}
    </View>
  );
}

/** Listenin altında "devamı yüklenemedi" satırı. */
export function LoadMoreError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.more}>
      <Button label={t('feed.error.more')} variant="ghost" size="sm" icon="refresh" onPress={onRetry} />
    </View>
  );
}

export function FeedEndTitle() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.endTitle}>
      <Text variant="titleSm" center>{t('feed.end.title')}</Text>
      <Text variant="body" tone="textSecondary" center color={colors.textSecondary}>{t('feed.end.body')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonRow: { flexDirection: 'row', gap: Spacing.md, padding: Spacing.screenX },
  skeletonCopy: { flex: 1, gap: 10 },
  skeletonMedia: { marginTop: Spacing.xs },
  skeletonActions: { flexDirection: 'row', justifyContent: 'space-between', maxWidth: 255, marginTop: Spacing.md },
  followingEmpty: { paddingTop: Spacing.xxl, paddingBottom: Spacing.xl },
  errorActions: { flexDirection: 'row', gap: Spacing.sm },
  more: { alignItems: 'center', paddingVertical: Spacing.lg },
  endTitle: { gap: Spacing.xs, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.section },
});
