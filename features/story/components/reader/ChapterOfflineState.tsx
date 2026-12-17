import { Text } from '@/components/ui';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReaderColors } from './types';

type Props = { storyId: string; colors: ReaderColors; onRetry: () => void };

/**
 * İnternetsiz açılan, daha önce hiç yüklenmemiş bölüm: boş sayfa yerine ne
 * olduğunu söyler. Bağlantı gelince bölüm kendiliğinden yüklenir (useChapterContent);
 * "Tekrar dene" elle ister. Hikâye offline kütüphanede değilse ekleme önerilir.
 */
export function ChapterOfflineState({ storyId, colors, onRetry }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const downloaded = useAppSelector(state => state.story.offlineStories.some(story => story.id === storyId));

  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={36} color={colors.textSecondary} />
      <Text variant="title" color={colors.text} style={styles.center}>{t('reader.offline.title')}</Text>
      <Text variant="body" color={colors.textSecondary} style={styles.center}>{t('reader.offline.body')}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.retry, { backgroundColor: colors.accent, opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <Ionicons name="refresh" size={16} color={colors.onAccent} />
        <Text variant="bodyStrong" color={colors.onAccent}>{t('reader.offline.retry')}</Text>
      </Pressable>
      <View style={[styles.tip, { borderColor: colors.border }]}>
        <Text variant="caption" color={colors.textSecondary} style={styles.center}>
          {t(downloaded ? 'reader.offline.tipDownloaded' : 'reader.offline.tip')}
        </Text>
        <Pressable accessibilityRole="link" hitSlop={10} onPress={() => router.push('/profile/offline')}>
          <Text variant="label" color={colors.onAccentSoft}>{t('reader.offline.library')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xxl },
  center: { textAlign: 'center' },
  retry: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.sm,
    height: 44, paddingHorizontal: Spacing.xl, borderRadius: Radius.md,
  },
  tip: {
    alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.lg, paddingTop: Spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth, alignSelf: 'stretch',
  },
});
