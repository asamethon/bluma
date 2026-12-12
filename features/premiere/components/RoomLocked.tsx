import { Button, ProgressBar, Text } from '@/components/ui';
import { Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useLockedProgress } from '../hooks/useLockedProgress';
import type { RoomLabel, RoomView } from '../types';
import { clock } from '../utils/format';

type Props = { view: RoomView; label: RoomLabel; onContinue: () => void };

/**
 * Kilitli oda (bölümü bitirmeyen): spoiler olmasın diye neden kapalı, okuma
 * ilerlemesi, "Okumaya devam et" ve kapanış saati.
 */
export function RoomLocked({ view, label, onContinue }: Props) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const progress = useLockedProgress(label.storyId, view.chapterId, label.chapterNumber);
  const percent = Math.round(progress * 100);
  const reason = view.inRoom
    ? t('premiere.locked.reasonCount', { number: label.chapterNumber, count: view.inRoom })
    : t('premiere.locked.reason', { number: label.chapterNumber });

  return (
    <View style={styles.root}>
      <View style={[styles.icon, { backgroundColor: alpha(colors.primary, 0.1) }]}>
        <Ionicons name="lock-closed-outline" size={22} color={colors.primary} />
      </View>
      <Text variant="titleSm" center>{t('premiere.locked.title')}</Text>
      <Text variant="body" tone="textSecondary" center>{reason}</Text>
      <View style={styles.progress}>
        <ProgressBar value={progress} color={colors.primary} height={4} style={styles.bar} />
        <Text variant="caption" tone="textSecondary">{t('premiere.locked.progress', { percent })}</Text>
      </View>
      <Button label={t('premiere.locked.continue')} icon="book-outline" onPress={onContinue} fullWidth />
      <Text variant="caption" tone="textSecondary" center>
        {t('premiere.locked.closesAt', { time: clock(view.endsAt, i18n.language) })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', gap: Spacing.md, paddingHorizontal: Spacing.xxl, paddingBottom: 80 },
  icon: { width: 52, height: 52, borderRadius: Radius.md, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginVertical: Spacing.sm },
  bar: { flex: 1 },
});
