import { useFlag } from '@/features/flags/hooks/useFlag';
import { useReducer } from 'react';
import {
  loadHourHistory, saveHourChoice, scheduleMinLeadMs, scheduleTestChip, TEST_SCHEDULE_LEAD_MS,
} from '../services/scheduleHours';
import {
  defaultPublishAt, inWindow, isHourSelected, orderedHours, withDay, withHour,
} from '../utils/scheduleChoice';

/** Seçimin kaynağı: gün/saat çipleri, iç build'lerin "+2 dk" çipi ya da sistem seçicisi ("Başka"). */
export type SchedulePicker = 'chip' | 'test' | 'other';

type State = {
  /** Açılış (ya da son dokunuş) anı: çiplerin uygunluğu buna göre. */
  now: number;
  publishAt: number | null;
  history: number[];
  premiere: boolean;
  picker: SchedulePicker;
};

const EMPTY: State = { now: 0, publishAt: null, history: [], premiere: true, picker: 'chip' };

/**
 * Planla seçimi (PublishSheet › Planla ve Stüdyo › Zamanı değiştir): gün ve
 * saat çipleri, prömiyer anahtarı (varsayılan açık). Açılış `prepare` ile bir
 * olay işleyicisinden yapılır; geçmiş cihazdan o an okunur.
 */
export function useScheduleChoice() {
  const premiereFlag = useFlag('premiere');
  const [state, patch] = useReducer((current: State, next: Partial<State>) => ({ ...current, ...next }), EMPTY);
  const minLead = scheduleMinLeadMs();
  const hours = orderedHours(state.history);

  const pick = (publishAt: number, picker: SchedulePicker = 'chip') => patch({ publishAt, picker, now: Date.now() });

  return {
    ...state,
    /** Prömiyer odası (`premiere` bayrağı) kapalıyken anahtar çizilmez ve plan prömiyersiz kurulur. */
    premiereAvailable: premiereFlag,
    premiere: premiereFlag && state.premiere,
    hours,
    minLead,
    /** İç build'lerde "+2 dk" deneme çipi. */
    testChip: scheduleTestChip(),
    valid: state.publishAt !== null && inWindow(state.publishAt, Date.now(), minLead),
    /** `initial`: değiştirilen planın zamanı; yoksa varsayılan çip. */
    prepare: async (initial?: { publishAt: number; premiere: boolean }) => {
      const history = await loadHourHistory();
      const now = Date.now();
      patch({
        now, history, picker: 'chip',
        publishAt: initial?.publishAt ?? defaultPublishAt(now, orderedHours(history), minLead),
        premiere: initial?.premiere ?? true,
      });
    },
    pickDay: (dayStart: number) => {
      const base = state.publishAt ?? defaultPublishAt(Date.now(), hours, minLead);
      if (base !== null) pick(withDay(base, dayStart));
    },
    pickHour: (hour: number, dayStart: number) => {
      // Sıra açılıştaki geçmişle sabit kalır (çip parmağın altında yer değiştirmesin); seçim sonraki açılışa yazılır.
      saveHourChoice(hour);
      pick(withHour(state.publishAt ?? dayStart, hour));
    },
    /** Yalnız iç build'ler: şimdi + 2 dk (uçtan uca deneme). */
    pickTest: () => pick(Date.now() + TEST_SCHEDULE_LEAD_MS, 'test'),
    /** "Başka": sistem tarih/saat seçicisinden (28 Aralık binary'si, PR 4.0n). */
    pickOther: (publishAt: number) => pick(publishAt, 'other'),
    hourSelected: (hour: number) => state.publishAt !== null && isHourSelected(state.publishAt, hour),
    setPremiere: (premiere: boolean) => patch({ premiere }),
  };
}

export type ScheduleChoice = ReturnType<typeof useScheduleChoice>;
