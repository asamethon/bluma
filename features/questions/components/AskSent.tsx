import { Button, Text } from '@/components/ui';
import { Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { nameParams } from '../utils/text';

/** Gönderildi onayı: "Sorun Mert'e ulaştı", açıklama, Tamam (tasarım: Yazara-Sor-Gonderildi). */
export function AskSent({ names, onDone }: { names: ReturnType<typeof nameParams>; onDone: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <View style={[styles.check, { backgroundColor: alpha(colors.success, 0.12) }]}>
        <Ionicons name="checkmark" size={24} color={colors.success} />
      </View>
      <Text variant="titleSm" center>{t('questions.sent.title', names)}</Text>
      <Text variant="body" tone="textSecondary" center>{t('questions.sent.body', names)}</Text>
      <Button label={t('questions.sent.done')} fullWidth onPress={onDone} style={styles.done} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg, paddingBottom: Spacing.lg },
  check: { width: 48, height: 48, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm },
  done: { marginTop: Spacing.md },
});
