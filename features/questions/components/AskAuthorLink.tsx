import { Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import type { FeedUser } from '@/features/feed/types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import { useQuestionBox } from '../hooks/useQuestionBox';
import { nameParams } from '../utils/text';
import { AskSheet } from './AskSheet';

/** Soru-Cevap kartının altında "Sen de Mert'e sor": yalnız kutusu sana açıksa. */
export function AskAuthorLink({ author }: { author: FeedUser }) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const { requireAuth } = useGuestGate();
  const box = useQuestionBox(author.id);
  const [asking, setAsking] = useState(false);
  if (!box) return null;
  // Profil girişindeki gibi ilk ad: "Sen de Mert'e sor" (tasarım).
  const name = author.displayName?.split(' ')[0] || author.username || '';
  return (
    <>
      <Pressable onPress={() => requireAuth('default') && setAsking(true)} hitSlop={8} style={styles.root}
        accessibilityRole="button">
        <Text variant="label" color={colors.primaryDark}>{t('questions.block.askToo', nameParams(name, i18n.language))}</Text>
      </Pressable>
      <AskSheet visible={asking} userId={author.id} name={name} allowAnonymous={box.allowAnonymous}
        onClose={() => setAsking(false)} />
    </>
  );
}

const styles = StyleSheet.create({ root: { alignSelf: 'flex-start', marginTop: Spacing.sm } });
