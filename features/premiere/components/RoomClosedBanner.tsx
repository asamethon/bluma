import { Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { RoomView } from '../types';

type Props = { view: RoomView; onComments: () => void };

/** Kapandı: salt okunur, "Sohbet kapandı · 1 saatte N mesaj", "Bölüm yorumlarına git". */
export function RoomClosedBanner({ view, onComments }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const minutes = Math.max(1, Math.round((new Date(view.endsAt).getTime() - new Date(view.startsAt).getTime()) / 60_000));
  const duration = minutes % 60 === 0
    ? t('premiere.closed.hours', { count: minutes / 60 })
    : t('premiere.closed.minutes', { count: minutes });

  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceVariant }]}>
      <Text variant="bodyStrong">{t('premiere.closed.title', { duration, count: view.messageCount })}</Text>
      <Text variant="caption" tone="textSecondary">
        {t(view.moved ? 'premiere.closed.moved' : 'premiere.closed.moving')}
      </Text>
      <View style={styles.action}>
        <Button label={t('premiere.closed.toComments')} icon="chatbubble-outline" size="sm" onPress={onComments} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { margin: Spacing.lg, marginBottom: Spacing.sm, padding: Spacing.lg, borderRadius: Radius.md, gap: Spacing.xs },
  action: { flexDirection: 'row', marginTop: Spacing.sm },
});
