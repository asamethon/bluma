import { Button, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useScheduleCopy } from '../../../hooks/useScheduleCopy';

/** Plan kuruldu: ne zaman yayına gireceği ve okurların geri sayımı gördüğü. */
export function PublishScheduled({ publishAt, onClose }: { publishAt: number | null; onClose: () => void }) {
  const { t } = useTranslation();
  const copy = useScheduleCopy();
  return (
    <View style={styles.body}>
      <Text variant="body" tone="textSecondary">
        {t('studio.schedule.doneMessage', { when: publishAt === null ? '' : copy.sentence(publishAt) })}
      </Text>
      <Button label={t('common.ok')} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.xs, gap: Spacing.md },
});
