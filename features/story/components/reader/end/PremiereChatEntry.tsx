import { Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { premiereRoomHref } from '@/features/premiere/utils/routes';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useServerNow } from '../../../hooks/useServerNow';
import { PREMIERE_WINDOW_MS, premiereMinutesLeft } from '../../../utils/countdown';
import type { ReaderColors } from '../types';

type Props = {
  colors: ReaderColors;
  startsAt: number;
  storyId: string;
  storyTitle: string;
  chapterId: string | null;
  chapterNumber: number;
  chapterTitle: string | null;
};

/**
 * Prömiyer sohbetine giriş (bileşen #40, `premiere` bayrağı). Yalnız prömiyerin
 * 1 saatlik süresinde, bölüm sonunda görünür; odaya gider (PR 4.9). Bitirmeyen
 * okur odada kilitli görünümü görür (sinyal bölüm sonunda gider).
 */
export function PremiereChatEntry({ colors, startsAt, storyId, storyTitle, chapterId, chapterNumber, chapterTitle }: Props) {
  const { t } = useTranslation();
  const { colors: app } = useTheme();
  const router = useRouter();
  const { requireAuth } = useGuestGate();
  const now = useServerNow(startsAt + PREMIERE_WINDOW_MS);
  const minutes = premiereMinutesLeft(startsAt, now);
  if (minutes === null || !chapterId) return null;

  const join = () => {
    if (!requireAuth('comment')) return;
    router.push(premiereRoomHref(chapterId, { storyId, storyTitle, chapterNumber, chapterTitle }, 'chapter_end'));
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.accentSoft }]}>
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: app.success }]} />
        <Text variant="overline" color={app.success}>{t('reader.premiere.open')}</Text>
      </View>
      <Text variant="storyTitle" color={colors.text}>{t('reader.premiere.title')}</Text>
      <Text variant="caption" color={colors.textSecondary}>{t('reader.premiere.minutesLeft', { count: minutes })}</Text>
      <View style={styles.action}>
        <Button
          label={t('reader.premiere.join')}
          size="sm"
          icon="chatbubbles-outline"
          onPress={join}
          palette={{ bg: colors.accent, fg: colors.onAccent }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  action: { flexDirection: 'row', marginTop: Spacing.sm },
});
