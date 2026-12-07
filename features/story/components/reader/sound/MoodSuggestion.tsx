import { Text } from '@/components/ui';
import { Motion, Radius, Spacing } from '@/constants/theme';
import type { ReaderMood } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMoodSuggestion } from '../../../hooks/useMoodSuggestion';
import { AMBIENCE_ICONS } from '../../../services/ambience/ambienceCatalog';
import type { ReaderColors } from '../types';

type Props = { colors: ReaderColors; chapterKey: string | null; mood: ReaderMood | null };

/**
 * Bölüm künyesinin altında, metinle birlikte kayan ruh hali önerisi:
 * "Başlat" ambiyansı açar, × o bölümde bir daha göstermez (cihazda kalıcı).
 */
export function MoodSuggestion({ colors, chapterKey, mood }: Props) {
  const { t } = useTranslation();
  const suggestion = useMoodSuggestion(chapterKey, mood);
  if (!suggestion.visible || !mood) return null;
  const name = t(`reader.moods.${mood}`);

  return (
    <View style={[styles.box, { backgroundColor: colors.surface }]}>
      <Ionicons name={AMBIENCE_ICONS[mood]} size={20} color={colors.onAccentSoft} />
      <View style={styles.copy}>
        <Text variant="label" color={colors.text}>{t('reader.moodTitle', { mood: t(`reader.moodsInline.${mood}`) })}</Text>
        <Text variant="caption" color={colors.textSecondary}>{t('reader.moodHint')}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('reader.moodStartLabel', { mood: name })}
        onPress={suggestion.start}
        style={({ pressed }) => [styles.start, { backgroundColor: colors.accentSoft, opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <Ionicons name="play" size={14} color={colors.onAccentSoft} />
        <Text variant="label" color={colors.onAccentSoft}>{t('reader.moodStart')}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('reader.moodDismiss')}
        hitSlop={4}
        onPress={suggestion.dismiss}
        style={styles.dismiss}
      >
        <Ionicons name="close" size={16} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.xs,
    borderRadius: Radius.md,
    marginBottom: Spacing.lg,
  },
  copy: { flex: 1, minWidth: 0 },
  start: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dismiss: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
});
