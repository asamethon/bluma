import { Switch, Text } from '@/components/ui';
import { Fonts, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';
import type { useAskQuestion } from '../hooks/useAskQuestion';
import { QUESTION_MAX, textLength, type nameParams } from '../utils/text';

type Props = {
  ask: ReturnType<typeof useAskQuestion>;
  names: ReturnType<typeof nameParams>;
  allowAnonymous: boolean;
};

/** Metin kutusu + sayaç, "Adımı gizle" ve dürüstlük notu (tasarım: Yazara-Sor-Sheet). */
export function AskForm({ ask, names, allowAnonymous }: Props) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const length = textLength(ask.body.trim());

  return (
    <View style={styles.root}>
      <View>
        <TextInput
          value={ask.body}
          onChangeText={ask.change}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={t('questions.ask.placeholder')}
          placeholderTextColor={colors.textLight}
          multiline
          autoFocus
          maxLength={QUESTION_MAX * 2}
          selectionColor={colors.primary}
          style={[styles.input, {
            color: colors.text, backgroundColor: colors.surface,
            borderColor: focused ? colors.primaryLight : colors.border, borderWidth: focused ? 1.5 : borders.thin,
          }]}
        />
        <Text variant="caption" color={length > QUESTION_MAX ? colors.error : colors.textLight} style={styles.count}>
          {`${length}/${QUESTION_MAX}`}
        </Text>
      </View>

      {allowAnonymous ? (
        <>
          <View style={[styles.toggle, { borderTopColor: colors.divider, borderTopWidth: borders.hair }]}>
            <Ionicons name="eye-off-outline" size={18} color={colors.textSecondary} />
            <View style={styles.flex}>
              <Text variant="bodyStrong">{t('questions.ask.hideName')}</Text>
              <Text variant="caption" tone="textSecondary">{t('questions.ask.hideNameHint', names)}</Text>
            </View>
            <Switch checked={ask.anonymous} onChange={ask.setAnonymous} />
          </View>
          <View style={[styles.honesty, { backgroundColor: colors.surfaceVariant }]}>
            <Ionicons name="shield-checkmark-outline" size={14} color={colors.textSecondary} style={styles.shield} />
            <Text variant="caption" tone="textSecondary" style={styles.flex}>{t('questions.ask.honesty', names)}</Text>
          </View>
        </>
      ) : (
        <Text variant="caption" tone="textSecondary">{t('questions.ask.named', names)}</Text>
      )}
      <Text variant="caption" tone="textSecondary">{t('questions.ask.unanswered')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.md },
  input: {
    minHeight: 96, maxHeight: 180, borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingTop: Spacing.md,
    paddingBottom: Spacing.md, fontFamily: Fonts.sansRegular, fontSize: 15, lineHeight: 22, textAlignVertical: 'top',
  },
  count: { alignSelf: 'flex-end', marginTop: Spacing.xs },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingTop: Spacing.md },
  flex: { flex: 1 },
  honesty: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md },
  shield: { marginTop: 1 },
});
