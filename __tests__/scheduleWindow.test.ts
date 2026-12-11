import {
  clampToScheduleWindow,
  combineDayAndTime,
  scheduleBounds,
} from '@/features/story/utils/scheduleWindow';

const now = new Date(2026, 11, 11, 20, 3, 27);

describe('scheduleBounds', () => {
  it('en erken an 15 dk sonrası, 5 dakikalık dilime yukarı yuvarlanır', () => {
    const { min } = scheduleBounds(now);
    expect(min).toEqual(new Date(2026, 11, 11, 20, 20, 0));
  });

  it('en geç an 30 gün sonrası, dilime aşağı yuvarlanır', () => {
    const { max } = scheduleBounds(now);
    expect(max).toEqual(new Date(2027, 0, 10, 20, 0, 0));
  });
});

describe('clampToScheduleWindow', () => {
  it('pencere içindeki anı yalnız saniyelerden arındırır', () => {
    expect(clampToScheduleWindow(new Date(2026, 11, 12, 21, 7, 45), now)).toEqual(new Date(2026, 11, 12, 21, 7, 0));
  });

  it('çok erken seçimi en erken ana çeker (Android saat seçicisinde alt sınır yok)', () => {
    expect(clampToScheduleWindow(new Date(2026, 11, 11, 20, 10), now)).toEqual(new Date(2026, 11, 11, 20, 20));
  });

  it('30 günden sonrasını en geç ana çeker', () => {
    expect(clampToScheduleWindow(new Date(2027, 1, 1, 9, 0), now)).toEqual(new Date(2027, 0, 10, 20, 0));
  });
});

describe('combineDayAndTime', () => {
  it('günü ilkinden, saati ikinciden alır', () => {
    const day = new Date(2026, 11, 18, 0, 0);
    const time = new Date(2026, 11, 11, 21, 30, 59);
    expect(combineDayAndTime(day, time)).toEqual(new Date(2026, 11, 18, 21, 30, 0));
  });
});
