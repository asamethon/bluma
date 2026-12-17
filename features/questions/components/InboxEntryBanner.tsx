import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePendingQuestions } from '../hooks/useQuestionInbox';
import { useQuestionsEnabled } from '../hooks/useQuestionsEnabled';

/** Stüdyo'da "Gelen sorular · 6 soru yanıt bekliyor" (tasarım: Studyo-Planli-Menu). */
export function InboxEntryBanner() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const enabled = useQuestionsEnabled();
  const pending = usePendingQuestions(enabled);
  if (!enabled || pending == null) return null;

  return (
    <Pressable
      onPress={() => router.push('/questions')}
      accessibilityRole="button"
      style={({ pressed }) => [styles.root, { backgroundColor: colors.primarySoft, opacity: pressed ? Motion.pressOpacity : 1 }]}
    >
      <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.primary} />
      <View style={styles.copy}>
        <Text variant="bodyStrong">{t('questions.entryOwn.title')}</Text>
        <Text variant="caption" tone="textSecondary">
          {pending > 0 ? t('questions.entryOwn.pending', { count: pending }) : t('questions.entryOwn.none')}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color={colors.textLight} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md,
    marginHorizontal: Spacing.screenX, marginTop: Spacing.lg,
  },
  copy: { flex: 1 },
});
