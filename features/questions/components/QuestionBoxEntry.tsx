import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQuestionBox } from '../hooks/useQuestionBox';
import { nameParams } from '../utils/text';
import { AskSheet } from './AskSheet';

/**
 * Profilde istatistiklerin altında "Mert'e soru sor" (#52). Kutu kapalıysa,
 * engel varsa ya da yalnız takipçilere açık ve takip etmiyorsan hiç görünmez.
 */
export function QuestionBoxEntry({ userId, name }: { userId: string; name: string }) {
  const { colors, borders } = useTheme();
  const { t, i18n } = useTranslation();
  const { requireAuth } = useGuestGate();
  const box = useQuestionBox(userId, true);
  const [asking, setAsking] = useState(false);
  if (!box) return null;
  const names = nameParams(name, i18n.language);
  const meta = [
    box.answered > 0 ? t('questions.entry.answered', { count: box.answered }) : t('questions.entry.first'),
    box.allowAnonymous ? t('questions.entry.anonymous') : null,
  ].filter(Boolean).join(' · ');
  const ask = () => {
    if (requireAuth('default')) setAsking(true);
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={ask}
        accessibilityRole="button"
        style={({ pressed }) => [styles.card, {
          backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borders.hair,
          opacity: pressed ? Motion.pressOpacity : 1,
        }]}
      >
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.primary} />
        </View>
        <View style={styles.copy}>
          <Text variant="bodyStrong" numberOfLines={1}>{t('questions.entry.title', names)}</Text>
          <Text variant="caption" tone="textSecondary" numberOfLines={1}>{meta}</Text>
        </View>
        <View style={[styles.cta, { backgroundColor: colors.primarySoft }]}>
          <Text variant="label" color={colors.primaryDark}>{t('questions.entry.cta')}</Text>
        </View>
      </Pressable>
      <AskSheet
        visible={asking}
        userId={userId}
        name={name}
        allowAnonymous={box.allowAnonymous}
        onClose={() => setAsking(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: Spacing.lg, paddingHorizontal: Spacing.screenX },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.md },
  icon: { width: 36, height: 36, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  cta: { paddingHorizontal: Spacing.md, height: 32, borderRadius: Radius.sm, justifyContent: 'center' },
});
