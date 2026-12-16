import { Button, Sheet, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useAskQuestion } from '../hooks/useAskQuestion';
import { nameParams } from '../utils/text';
import { AskForm } from './AskForm';
import { AskSent } from './AskSent';

type Props = { visible: boolean; userId: string; name: string; allowAnonymous: boolean; onClose: () => void };

/** Soru gönderme (#53): 300 karakter, "Adımı gizle" (yazar anonimi açtıysa), dürüstlük notu; sonra onay. */
export function AskSheet({ visible, userId, name, allowAnonymous, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const ask = useAskQuestion(userId, allowAnonymous);
  const names = nameParams(name, i18n.language);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={ask.reset}
      title={ask.sent ? undefined : t('questions.ask.title', names)}
    >
      {ask.sent ? (
        <AskSent names={names} onDone={onClose} />
      ) : (
        <View style={styles.body}>
          <AskForm ask={ask} names={names} allowAnonymous={allowAnonymous} />
          <Button
            label={t('questions.ask.send')}
            fullWidth
            loading={ask.sending}
            disabled={!ask.ready}
            onPress={() => void ask.send()}
          />
          {ask.error ? (
            <Text variant="caption" tone="error" center>{t(`questions.ask.errors.${ask.error}`)}</Text>
          ) : null}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({ body: { gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.lg } });
