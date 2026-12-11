import { DateTimePickerAndroid, type AndroidNativeProps } from '@react-native-community/datetimepicker';
import { clampToScheduleWindow, combineDayAndTime, scheduleBounds } from '../utils/scheduleWindow';

type Labels = { ok: string; cancel: string };

function openDialog(props: Omit<AndroidNativeProps, 'onChange'>): Promise<Date | null> {
  return new Promise(resolve => {
    DateTimePickerAndroid.open({
      ...props,
      onChange: (event, date) => resolve(event.type === 'set' && date ? date : null),
      onError: () => resolve(null),
    });
  });
}

/**
 * Android sistem seçicisi: önce gün (pencereyle sınırlı takvim), sonra saat.
 * Saat diyaloğunun alt sınırı yok; sonuç pencereye sığdırılır (bugün ve
 * 15 dakikadan erken seçilen saat en erken ana çekilir). Vazgeçilirse null.
 */
export async function pickScheduleAndroid(initial: Date, labels: Labels): Promise<Date | null> {
  const { min, max } = scheduleBounds(new Date());
  const buttons = { positiveButton: { label: labels.ok }, negativeButton: { label: labels.cancel } };
  const day = await openDialog({ value: initial, mode: 'date', minimumDate: min, maximumDate: max, ...buttons });
  if (!day) return null;
  const time = await openDialog({ value: initial, mode: 'time', is24Hour: true, ...buttons });
  if (!time) return null;
  return clampToScheduleWindow(combineDayAndTime(day, time), new Date());
}
