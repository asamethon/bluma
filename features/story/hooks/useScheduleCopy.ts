import { useTranslation } from 'react-i18next';
import { publishLabelParts } from '../utils/countdown';
import { leadParts, trTimeSuffix } from '../utils/scheduleChoice';

const capital = (value: string, language: string) => value.charAt(0).toLocaleUpperCase(language) + value.slice(1);

/**
 * Planlı yayının metinleri tek yerde, okuyanın dilinde ve yerel saatinde:
 * gün çipi, düz cümle, kalan süre, kısa zaman ("Cuma 21:00"), birincil buton.
 */
export function useScheduleCopy() {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const time = (at: number) => new Date(at).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });

  /** "Bugün 21:00" · "Yarın 21:00" · "Cuma 21:00" · "18 Ara 21:00" (geri sayımla aynı dil). */
  const when = (at: number, now = Date.now()) => {
    const label = publishLabelParts(at, now, language);
    return label.day === 'today' || label.day === 'tomorrow'
      ? t(`reader.countdown.${label.day}`, { time: label.time })
      : t('reader.countdown.onDay', { day: label.dayText, time: label.time });
  };

  return {
    when,
    time,
    dayChip: (dayStart: number, index: number) => {
      if (index === 0) return t('studio.schedule.today');
      if (index === 1) return t('studio.schedule.tomorrow');
      const date = new Date(dayStart);
      return t('studio.schedule.dayChip', {
        weekday: capital(date.toLocaleDateString(language, { weekday: 'short' }), language),
        day: date.getDate(),
      });
    },
    /** "Cuma 4 Aralık, 21:00". */
    sentence: (at: number) => {
      const date = new Date(at);
      return t('studio.schedule.sentence', {
        weekday: capital(date.toLocaleDateString(language, { weekday: 'long' }), language),
        date: date.toLocaleDateString(language, { day: 'numeric', month: 'long' }),
        time: time(at),
      });
    },
    /** "2 gün 4 saat sonra". */
    lead: (at: number, now = Date.now()) => t('studio.schedule.lead', {
      time: leadParts(at - now).map(part => t(`studio.schedule.unit.${part.unit}`, { count: part.count })).join(' '),
    }),
    /** "Cuma 21:00’de yayınla": Türkçede bulunma eki saatin okunuşuna göre eklenir. */
    cta: (at: number) => {
      const date = new Date(at);
      const text = when(at);
      return t('studio.schedule.cta', {
        when: language.startsWith('tr') ? `${text}’${trTimeSuffix(date.getHours(), date.getMinutes())}` : text,
      });
    },
    /** Stüdyo ve editör rozeti: "Planlandı · Cuma 21:00". */
    badge: (at: number) => t('studio.schedule.badge', { when: when(at) }),
  };
}
