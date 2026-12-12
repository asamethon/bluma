import {
  atLocalTime, defaultPublishAt, inWindow, isHourSelected, leadParts, localDayStart, orderedHours, rememberHour,
  scheduleDays, trTimeSuffix, withDay, withHour,
} from '@/features/story/utils/scheduleChoice';
import { studioChapterRows } from '@/features/story/utils/studioChapterRows';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const MIN_LEAD = 15 * MIN;
// Yerel saatle 2 Aralık 2026 Çarşamba 14:10.
const NOW = new Date(2026, 11, 2, 14, 10).getTime();

describe('gün ve saat çipleri', () => {
  it('beş gün: bugün, yarın ve sonraki üç gün, yerel gün başında', () => {
    const days = scheduleDays(NOW);
    expect(days).toHaveLength(5);
    expect(days[0]).toBe(localDayStart(NOW));
    expect(new Date(days[4]).getDate()).toBe(6);
    expect(days.every(day => new Date(day).getHours() === 0)).toBe(true);
  });

  it('saatler: en sık seçilen önde, eşitlikte en son seçilen, sonra doğal sıra', () => {
    expect(orderedHours([])).toEqual([19, 20, 21, 22]);
    expect(orderedHours([21, 20, 21])).toEqual([21, 20, 19, 22]);
    expect(orderedHours([22, 20])).toEqual([22, 20, 19, 21]);
    expect(orderedHours([9, 9, 9])).toEqual([19, 20, 21, 22]);
  });

  it('geçmiş en çok 10 seçim tutar, yenisi başta', () => {
    const history = rememberHour(Array.from({ length: 10 }, () => 19), 22);
    expect(history).toHaveLength(10);
    expect(history[0]).toBe(22);
  });

  it('gün değişince saat, saat değişince gün korunur', () => {
    const at = atLocalTime(localDayStart(NOW), 21);
    const friday = scheduleDays(NOW)[2];
    expect(new Date(withDay(at, friday)).getHours()).toBe(21);
    expect(sameDay(withDay(at, friday), friday)).toBe(true);
    expect(new Date(withHour(at, 19)).getHours()).toBe(19);
    expect(isHourSelected(withHour(at, 19), 19)).toBe(true);
    expect(isHourSelected(at + 30 * MIN, 21)).toBe(false);
  });
});

const sameDay = (a: number, b: number) => localDayStart(a) === localDayStart(b);

describe('pencere ve varsayılan', () => {
  it('en erken 15 dk, en geç 30 gün', () => {
    expect(inWindow(NOW + 14 * MIN, NOW, MIN_LEAD)).toBe(false);
    expect(inWindow(NOW + 15 * MIN, NOW, MIN_LEAD)).toBe(true);
    expect(inWindow(NOW + 30 * DAY + MIN, NOW, MIN_LEAD)).toBe(false);
  });

  it('varsayılan: bugün, sıralı ilk saat', () => {
    const at = defaultPublishAt(NOW, [21, 19, 20, 22], MIN_LEAD);
    expect(at && new Date(at).getHours()).toBe(21);
    expect(at && sameDay(at, NOW)).toBe(true);
  });

  it('bugünün saatleri geçtiyse yarın', () => {
    const late = new Date(2026, 11, 2, 22, 50).getTime();
    const at = defaultPublishAt(late, [19, 20, 21, 22], MIN_LEAD);
    expect(at && localDayStart(at)).toBe(scheduleDays(late)[1]);
    expect(at && new Date(at).getHours()).toBe(19);
  });
});

describe('kalan süre ve Türkçe ek', () => {
  it('en çok iki birim, sıfır birim yok, dakika yukarı', () => {
    expect(leadParts(2 * DAY + 4 * HOUR + 20 * MIN)).toEqual([{ unit: 'day', count: 2 }, { unit: 'hour', count: 4 }]);
    expect(leadParts(3 * DAY)).toEqual([{ unit: 'day', count: 3 }]);
    expect(leadParts(4 * HOUR + 30 * MIN)).toEqual([{ unit: 'hour', count: 4 }, { unit: 'minute', count: 30 }]);
    expect(leadParts(14 * MIN + 1000)).toEqual([{ unit: 'minute', count: 15 }]);
  });

  it('saatin okunuşuna göre de/da/te/ta', () => {
    expect(trTimeSuffix(21, 0)).toBe('de');
    expect(trTimeSuffix(19, 0)).toBe('da');
    expect(trTimeSuffix(20, 0)).toBe('de');
    expect(trTimeSuffix(22, 0)).toBe('de');
    expect(trTimeSuffix(23, 0)).toBe('te');
    expect(trTimeSuffix(10, 0)).toBe('da');
    expect(trTimeSuffix(0, 0)).toBe('da');
    expect(trTimeSuffix(21, 30)).toBe('da');
    expect(trTimeSuffix(21, 40)).toBe('ta');
    expect(trTimeSuffix(14, 5)).toBe('te');
  });
});

describe('Stüdyo bölüm satırları', () => {
  const titles = ['Bir', 'İki', 'Üç'];

  it('planlı yoksa yayında ve taslak', () => {
    expect(studioChapterRows({ titles, publishedCount: 2, scheduled: null }).map(row => row.status))
      .toEqual(['published', 'published', 'draft']);
  });

  it('planlı bölüm yayındakilerin ardında, editörde sondaki sıraya açılır', () => {
    const rows = studioChapterRows({ titles, counts: [10, 20, 30], publishedCount: 2,
      scheduled: { chapterId: 'c9', title: 'Plan', wordCount: 99 } });
    expect(rows.map(row => [row.title, row.number, row.editorIndex, row.status])).toEqual([
      ['Bir', 1, 0, 'published'], ['İki', 2, 1, 'published'], ['Plan', 3, 3, 'scheduled'], ['Üç', 4, 2, 'draft'],
    ]);
    expect(rows[2].words).toBe(99);
    expect(rows[3].words).toBe(30);
  });
});
