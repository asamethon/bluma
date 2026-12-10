import { Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import { useServerNow } from '../../../hooks/useServerNow';
import { trackPremiereJoin } from '../../../services/readerEvents';
import { PREMIERE_WINDOW_MS, premiereMinutesLeft } from '../../../utils/countdown';
import type { ReaderColors } from '../types';

type Props = { colors: ReaderColors; startsAt: number };

/**
 * Prömiyer sohbetine giriş (bileşen #40, `premiere` bayrağı). Yalnız prömiyerin
 * 1 saatlik süresinde ve bölümü bitirene (bölüm sonu) görünür. Oda Faz 4'te:
 * şimdilik dokunuş ölçülür ve "yakında" notu çıkar.
 */
export function PremiereChatEntry({ colors, startsAt }: Props) {
  const { t } = useTranslation();
  const { colors: app } = useTheme();
  const now = useServerNow(startsAt + PREMIERE_WINDOW_MS);
  const minutes = premiereMinutesLeft(startsAt, now);
  if (minutes === null) return null;

  const join = () => {
    trackPremiereJoin();
    Alert.alert(t('reader.premiere.soonTitle'), t('reader.premiere.soonMessage'));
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
        <Button label={t('reader.premiere.join')} variant="primary" size="sm" icon="chatbubbles-outline" onPress={join} />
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
