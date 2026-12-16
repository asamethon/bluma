import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import type { PostQuestion } from '@/features/feed/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

/**
 * Akış kartında yanıtlanan soru (Tur 1 #16): "Anonim bir okur sordu" ya da
 * "Ece sordu" + soru. Anonimde sunucu soranı hiç göndermez.
 */
export function QuestionBlock({ question }: { question: PostQuestion }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const label = question.anonymous || !question.asker
    ? t('questions.block.anonymous')
    : t('questions.block.named', { name: question.asker.displayName || `@${question.asker.username ?? ''}` });
  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceVariant }]}>
      <View style={styles.head}>
        <Ionicons name="chatbubble-ellipses-outline" size={14} color={colors.textSecondary} />
        <Text variant="labelSm" tone="textSecondary" numberOfLines={1}>{label}</Text>
      </View>
      <Text variant="bodyStrong" style={styles.body}>{question.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: 10, marginBottom: 10, paddingVertical: Spacing.md, paddingHorizontal: 14, borderRadius: Radius.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  body: { marginTop: Spacing.xs },
});
