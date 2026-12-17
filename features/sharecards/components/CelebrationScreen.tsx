import { EmptyState, IconButton, Screen, Text } from '@/components/ui';
import { ContentMaxWidth, Spacing, Typography, useTheme } from '@/constants/theme';
import { Stack } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCelebrationView } from '../hooks/useCelebrationView';
import { useShareCard } from '../hooks/useShareCard';
import type { CardSpec } from '../types';
import { celebrationCopy } from '../utils/celebrationCopy';
import { cardLineHeight } from '../utils/lineHeight';
import { CardStage } from './CardStage';
import { ShareActions } from './ShareActions';

/**
 * Kutlama (dönüm noktası, Sadık Okur, İlk okurlar): "Bin kişi olduk"
 * ekranının düzeni + paylaşılabilir kart. Konfeti yok. Dönüm noktası `milestone`
 * bildiriminden açılır (PR 4.12): Story birincil, Kaydet · Mesaj ikincil.
 */
export function CelebrationScreen({ spec }: { spec: CardSpec | null }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const card = useShareCard(spec);
  const copy = spec ? celebrationCopy(spec) : null;
  useCelebrationView(spec?.kind);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  return (
    <Screen edges={[]} style={{ flex: 1, backgroundColor: colors.background }} maxContentWidth={ContentMaxWidth.content}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <IconButton icon="close" onPress={close} accessibilityLabel={t('shareCards.close')} />
      </View>
      {!spec || !copy ? (
        <View style={styles.center}><EmptyState icon="sparkles-outline" title={t('shareCards.unavailable')} /></View>
      ) : (
        <View style={[styles.body, { paddingBottom: insets.bottom + Spacing.lg }]}>
          <Animated.View entering={FadeIn.duration(450)} style={styles.intro}>
            <Text variant="overline" tone="textLight" center>{copy.overline}</Text>
            <Text variant="titleSm" center style={styles.title}>{copy.title}</Text>
            {copy.body ? <Text variant="body" tone="textSecondary" center>{copy.body}</Text> : null}
          </Animated.View>
          <Animated.View entering={FadeIn.delay(150).duration(500)} style={styles.stage}>
            <CardStage spec={spec} format="story" cardRef={card.cardRef} maxWidthRatio={0.62} />
          </Animated.View>
          <ShareActions secondary={spec.kind === 'milestone' ? ['save', 'message'] : ['save']} busy={card.busy} onRun={card.run} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.screenX, flexDirection: 'row', justifyContent: 'flex-end' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xxl },
  body: { flex: 1, paddingHorizontal: Spacing.screenX, gap: Spacing.lg },
  intro: { gap: Spacing.xs },
  // titleSm 21/28 (1.33) Android'de "İlk okurlardansın"ın İ noktasını sınırda keser; serif 1.4.
  title: { lineHeight: cardLineHeight(Typography.titleSm.fontSize, 'serif') },
  stage: { flex: 1 },
});
