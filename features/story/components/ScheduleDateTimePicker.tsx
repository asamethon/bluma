import DateTimePicker from '@react-native-community/datetimepicker';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import i18n from '@/i18n';
import type { ScheduleDateTimePickerState } from '../hooks/useScheduleDateTimePicker';
import { SCHEDULE_MINUTE_STEP, scheduleBounds } from '../utils/scheduleWindow';

/**
 * iOS satır içi takvim + saat (PublishSheet içinde "Başka"ya basınca açılır).
 * Android'de hiçbir şey çizmez: orada seçici sistem diyaloğudur.
 */
export function ScheduleDateTimePicker({ picker }: { picker: ScheduleDateTimePickerState }) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  if (!picker.draft) return null;
  const { min, max } = scheduleBounds(new Date());

  return (
    <View style={styles.root}>
      <DateTimePicker
        value={picker.draft}
        mode="datetime"
        display="inline"
        minimumDate={min}
        maximumDate={max}
        minuteInterval={SCHEDULE_MINUTE_STEP}
        locale={i18n.language}
        accentColor={colors.primary}
        themeVariant={scheme}
        onChange={(_, date) => date && picker.setDraft(date)}
      />
      <View style={styles.actions}>
        <Button label={t('common.cancel')} variant="secondary" size="sm" onPress={picker.cancel} />
        <Button label={t('common.ok')} size="sm" onPress={picker.confirm} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.sm },
});
