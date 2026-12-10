import { countdownParts, countdownTickMs, premiereMinutesLeft, publishLabelParts } from '@/features/story/utils/countdown';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('countdownParts', () => {
  it('bir günden uzun: gün · sa · dk, ilk parça dolgusuz', () => {
    expect(countdownParts(2 * DAY + 4 * HOUR + 31 * MIN + 59_000)).toEqual([
      { value: '2', unit: 'day' }, { value: '04', unit: 'hour' }, { value: '31', unit: 'minute' },
    ]);
  });
  it('bir günden kısa: sa · dk · sn', () => {
    expect(countdownParts(3 * HOUR + 5 * MIN + 7_400)).toEqual([
      { value: '3', unit: 'hour' }, { value: '05', unit: 'minute' }, { value: '07', unit: 'second' },
    ]);
  });
  it('süre doldu ya da geçti: sıfır, eksi yok', () => {
    expect(countdownParts(-5000).map(part => part.value)).toEqual(['0', '00', '00']);
  });
});

describe('countdownTickMs', () => {
  it('saniye görünürken 1 sn, uzun sürede dakika sınırına kadar, bitince 0', () => {
    expect(countdownTickMs(5 * MIN)).toBe(1000);
    expect(countdownTickMs(2 * DAY + 20_000)).toBe(20_000);
    expect(countdownTickMs(2 * DAY)).toBe(MIN);
    expect(countdownTickMs(0)).toBe(0);
  });
});

describe('publishLabelParts (yerel saat)', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).getTime();
  it('aynı yerel gün: bugün; ertesi gün: yarın', () => {
    expect(publishLabelParts(at(10, 21), at(10, 9), 'tr')).toMatchObject({ day: 'today', time: '21:00' });
    expect(publishLabelParts(at(11, 0), at(10, 23), 'tr').day).toBe('tomorrow');
  });
  it('altı gün içinde hafta günü, daha uzakta tarih', () => {
    const weekday = publishLabelParts(at(12, 21), at(10, 9), 'tr');
    expect(weekday.day).toBe('weekday');
    expect(weekday.dayText).toBe('Cumartesi');
    expect(publishLabelParts(at(20, 21), at(10, 9), 'tr').day).toBe('date');
  });
  it('geçmiş an bugün sayılır', () => {
    expect(publishLabelParts(at(9, 21), at(10, 9), 'tr').day).toBe('today');
  });
});

describe('premiereMinutesLeft', () => {
  it('başlamadan ve 1 saat dolunca kapalı; içinde kalan dakika', () => {
    expect(premiereMinutesLeft(null, 0)).toBeNull();
    expect(premiereMinutesLeft(10 * MIN, 0)).toBeNull();
    expect(premiereMinutesLeft(0, 14 * MIN + 1)).toBe(46);
    expect(premiereMinutesLeft(0, HOUR)).toBeNull();
  });
});
