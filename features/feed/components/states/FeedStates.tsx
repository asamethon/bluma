import { Button, Divider, EmptyState, Skeleton, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

/** İskelet: başlık ve sekmeler gerçek, yalnız liste iskelet. Parıltı yok, sabit ton. */
export function FeedSkeleton() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1, 2].map(row => (
        <View key={row}>
          <View style={styles.skeletonRow}>
            <Skeleton width={40} height={40} radius={20} />
            <View style={styles.skeletonCopy}>
              <Skeleton width="45%" height={12} />
              <Skeleton width="100%" height={12} />
              <Skeleton width="80%" height={12} />
              <Skeleton width="100%" height={140} style={styles.skeletonMedia} />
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
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View>
      <EmptyState
        icon="cloud-offline-outline"
        title={t('feed.error.title')}
        description={t('feed.error.body')}
        actionLabel={t('feed.error.retry')}
        onAction={onRetry}
      />
      <Button label={t('feed.error.library')} variant="ghost" onPress={() => router.push('/library')} style={styles.escape} />
    </View>
  );
}

/** Takip boş: suçlamaz, davet eder. Misafirde aynı yer giriş kapısıdır. */
export function FollowingEmpty({ guest }: { guest: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { startAuth } = useGuestGate();
  const copy = guest ? 'feed.guestFollowing' : 'feed.followingEmpty';
  return (
    <EmptyState
      icon="people-outline"
      title={t(`${copy}.title`)}
      description={t(`${copy}.body`)}
      actionLabel={t(`${copy}.action`)}
      onAction={guest ? () => startAuth('signup') : () => router.push('/find')}
    />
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
  skeletonCopy: { flex: 1, gap: Spacing.sm },
  skeletonMedia: { marginTop: Spacing.xs },
  escape: { alignSelf: 'center', marginTop: -Spacing.xl },
  more: { alignItems: 'center', paddingVertical: Spacing.lg },
  endTitle: { gap: Spacing.xs, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.section },
});
