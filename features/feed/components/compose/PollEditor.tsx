import { PollOptionInputs, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { POLL_DURATIONS, type PollDuration } from '../../utils/composeDraft';

function DurationChip({ hours, active, onPress }: { hours: PollDuration; active: boolean; onPress: () => void }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        { borderWidth: borders.thin, borderColor: active ? colors.primaryLight : colors.border },
        active && { backgroundColor: colors.primarySoft },
      ]}
    >
      <Text variant="bodyStrong" color={active ? colors.primaryDark : colors.text}>
        {t(`feed.compose.poll.duration.${hours}`)}
      </Text>
    </Pressable>
  );
}

/** Anket düzenleyici: soru gövde metnidir; 2–4 seçenek, süre 1 gün / 3 gün / 1 hafta. */
export function PollEditor({ options, duration, onOption, onDuration, onRemove }: {
  options: string[];
  duration: PollDuration;
  onOption: (index: number, text: string) => void;
  onDuration: (hours: PollDuration) => void;
  onRemove: () => void;
}) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borders.thin }]}>
        <View style={styles.header}>
          <Ionicons name="reorder-three-outline" size={20} color={colors.primary} />
          <Text variant="bodyStrong" style={styles.title}>{t('feed.compose.poll.title')}</Text>
          <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button">
            <Text variant="bodyStrong" color={colors.error}>{t('feed.compose.poll.remove')}</Text>
          </Pressable>
        </View>
        <PollOptionInputs options={options} onOption={onOption} />
        <View style={styles.durations}>
          <Text variant="body" tone="textSecondary" style={styles.durationLabel}>{t('feed.compose.poll.durationLabel')}</Text>
          {POLL_DURATIONS.map(hours => (
            <DurationChip key={hours} hours={hours} active={hours === duration} onPress={() => onDuration(hours)} />
          ))}
        </View>
      </View>
      <View style={styles.note}>
        <Ionicons name="image-outline" size={16} color={colors.textSecondary} />
        <Text variant="label" tone="textSecondary" style={styles.noteText}>{t('feed.compose.poll.note')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: Spacing.md, gap: Spacing.md },
  card: { borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.xs },
  title: { flex: 1 },
  durations: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.sm },
  durationLabel: { flex: 1 },
  chip: { height: 28, paddingHorizontal: 12, borderRadius: Radius.md, justifyContent: 'center' },
  note: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  noteText: { flex: 1 },
});
