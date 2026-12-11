import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { pickScheduleAndroid } from '../services/schedulePickerAndroid';
import { clampToScheduleWindow } from '../utils/scheduleWindow';

/**
 * PublishSheet › Planla › "Başka" (PR 4.7) için sistem tarih/saat seçicisi.
 * iOS'ta satır içi takvim+saat (`ScheduleDateTimePicker`, `draft` doluyken
 * görünür), Android'de önce gün sonra saat diyaloğu. Seçim her iki yolda da
 * planlama penceresine sığdırılıp `onPick`'e gider.
 *
 * Paket yalnız 28 Aralık binary'sinde var (PR 4.0n): "Başka" çipi
 * `hasDateTimePicker()` false iken hiç çizilmez (karar 9).
 */
export function useScheduleDateTimePicker(onPick: (date: Date) => void) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Date | null>(null);

  const open = (initial?: Date) => {
    const start = clampToScheduleWindow(initial ?? new Date(0), new Date());
    if (Platform.OS === 'android') {
      void pickScheduleAndroid(start, { ok: t('common.ok'), cancel: t('common.cancel') }).then(date => {
        if (date) onPick(date);
      });
      return;
    }
    setDraft(start);
  };

  const confirm = () => {
    if (draft) onPick(clampToScheduleWindow(draft, new Date()));
    setDraft(null);
  };

  return { draft, setDraft, open, confirm, cancel: () => setDraft(null) };
}

export type ScheduleDateTimePickerState = ReturnType<typeof useScheduleDateTimePicker>;
