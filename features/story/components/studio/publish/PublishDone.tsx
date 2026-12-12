import { Button, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

/** Yayın sonrası kapanış hâli (eski "Harika!" Alert'i): lansman ya da sonra. */
export function PublishDone({ onFinish }: { onFinish: (launch: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.body}>
      <Text variant="body" tone="textSecondary">{t('studio.publishedMessage')}</Text>
      <Button label={t('launch.makeLaunch')} icon="rocket-outline" onPress={() => onFinish(true)} />
      <Button label={t('launch.later')} variant="ghost" onPress={() => onFinish(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.xs, gap: Spacing.md },
});
