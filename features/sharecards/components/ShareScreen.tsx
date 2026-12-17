import { EmptyState, IconButton, Screen, SegmentedControl, Text } from '@/components/ui';
import { ContentMaxWidth, Spacing, useTheme } from '@/constants/theme';
import { Stack } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShareCard } from '../hooks/useShareCard';
import type { CardFormat, CardSpec } from '../types';
import { CardStage } from './CardStage';
import { ShareActions } from './ShareActions';

type Props = {
  spec: CardSpec | null;
  loading?: boolean;
  /** Kart yoksa gösterilen açıklama (ör. lansmanı yalnız yazar hazırlar). */
  emptyTitle?: string;
  emptyDescription?: string;
};

/**
 * Paylaşım ekranı (#58): kapat, başlık, 9:16 önizleme, "Instagram Story'de
 * Paylaş" birincil, Kaydet · Mesaj ikincil, bağlantı notu. Lansmanda Story ·
 * Gönderi seçimi ve Gönderi · Mesaj (bugünkü lansman ekranı).
 */
export function ShareScreen({ spec, loading, emptyTitle, emptyDescription }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const card = useShareCard(spec);
  const launch = spec?.kind === 'launch';
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  return (
    <Screen edges={[]} style={{ flex: 1, backgroundColor: colors.background }} maxContentWidth={ContentMaxWidth.content}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm, borderBottomColor: colors.divider }]}>
        <IconButton icon="close" onPress={close} accessibilityLabel={t('shareCards.close')} />
        <View style={styles.headerCopy}>
          <Text variant="heading" center numberOfLines={1}>
            {launch ? t('launch.title') : t(`shareCards.screen.${spec?.kind ?? 'qa'}`)}
          </Text>
          <Text variant="caption" tone="textLight" center>
            {launch ? t('launch.subtitle') : t('shareCards.screen.storySubtitle')}
          </Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>
      ) : !spec ? (
        <View style={styles.center}>
          <EmptyState icon="lock-closed-outline" title={emptyTitle ?? t('shareCards.unavailable')} description={emptyDescription} />
        </View>
      ) : (
        <View style={[styles.body, { paddingBottom: insets.bottom + Spacing.lg }]}>
          {launch ? (
            <SegmentedControl
              appearance="solid"
              value={card.format}
              options={[
                { value: 'story', label: t('launch.storyFormat'), icon: 'phone-portrait-outline' },
                { value: 'post', label: t('launch.postFormat'), icon: 'square-outline' },
              ]}
              onChange={value => card.setFormat(value as CardFormat)}
            />
          ) : null}
          <CardStage spec={spec} format={card.format} cardRef={card.cardRef} />
          <ShareActions
            heading={launch ? t('launch.shareWhere') : undefined}
            secondary={launch ? ['instagramPost', 'message'] : ['save', 'message']}
            busy={card.busy}
            onRun={card.run}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 68, paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center',
  },
  headerCopy: { flex: 1 },
  headerSpacer: { width: 44 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xxl },
  body: { flex: 1, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg, gap: Spacing.lg },
});
