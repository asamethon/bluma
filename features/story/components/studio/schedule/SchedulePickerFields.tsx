import { Chip, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { hasDateTimePicker } from '@/lib/nativeCapabilities';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { ScheduleChoice } from '../../../hooks/useScheduleChoice';
import { atLocalTime, inWindow, sameLocalDay, scheduleDays } from '../../../utils/scheduleChoice';
import { useScheduleCopy } from '../../../hooks/useScheduleCopy';

type Props = {
  choice: ScheduleChoice;
  /**
   * "Başka" → sistem tarih/saat seçicisi. Native modül yalnız 28 Aralık
   * binary'sinde (PR 4.0n bağlar); modül yoksa çip hiç çizilmez (karar 9).
   */
  onOther?: () => void;
};

/** Gün ve saat çipleri + seçimin düz cümlesi ("Cuma 4 Aralık, 21:00 · 2 gün 4 saat sonra"). */
export function SchedulePickerFields({ choice, onOther }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const copy = useScheduleCopy();
  const days = scheduleDays(choice.now || Date.now());
  const selectedDay = choice.publishAt === null ? null : days.find(day => sameLocalDay(day, choice.publishAt as number));
  const dayFor = selectedDay ?? days[0];
  const open = (at: number) => inWindow(at, choice.now || Date.now(), choice.minLead);
  const showOther = !!onOther && hasDateTimePicker();

  return (
    <View style={styles.box}>
      <Text variant="label" tone="textSecondary">{t('studio.schedule.day')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {days.map((day, index) => {
          // Gün, akşam saatlerinden en az biri pencereye giriyorsa seçilebilir.
          const usable = choice.hours.some(hour => open(atLocalTime(day, hour))) || (index === 0 && choice.testChip);
          return usable ? (
            <Chip key={day} label={copy.dayChip(day, index)} active={day === selectedDay && choice.picker !== 'other'}
              onPress={() => choice.pickDay(day)} />
          ) : null;
        })}
      </ScrollView>
      <Text variant="label" tone="textSecondary">{t('studio.schedule.hour')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {choice.hours.map(hour => (open(atLocalTime(dayFor, hour)) ? (
          <Chip key={hour} label={`${String(hour).padStart(2, '0')}:00`} active={choice.hourSelected(hour)}
            onPress={() => choice.pickHour(hour, dayFor)} />
        ) : null))}
        {choice.testChip ? <Chip label="+2 dk" active={choice.picker === 'test'} onPress={choice.pickTest} /> : null}
        {showOther ? <Chip label={t('studio.schedule.other')} active={choice.picker === 'other'} onPress={onOther} /> : null}
      </ScrollView>
      {choice.publishAt !== null ? (
        <View style={[styles.sentence, { backgroundColor: colors.surfaceVariant }]}>
          <Ionicons name="calendar-outline" size={15} color={colors.textSecondary} />
          <Text variant="bodyStrong" numberOfLines={1} style={styles.when}>{copy.sentence(choice.publishAt)}</Text>
          <Text variant="caption" tone="textSecondary" numberOfLines={1}>· {copy.lead(choice.publishAt)}</Text>
        </View>
      ) : (
        <Text variant="caption" tone="textSecondary">{t('studio.schedule.noSlot')}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.sm },
  chips: { gap: Spacing.xs, paddingVertical: 2 },
  sentence: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.sm, marginTop: Spacing.xs,
  },
  when: { flexShrink: 1 },
});
