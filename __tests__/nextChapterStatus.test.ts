import { demoNextChapterStatus, parseNextChapterStatus, withReminder } from '@/features/story/utils/nextChapterStatus';

describe('parseNextChapterStatus', () => {
  it('sunucu gövdesi: sayı, en çok 3 avatar, sunucu saati', () => {
    const parsed = parseNextChapterStatus({
      chapterId: 'c3', waiting: 42, reminded: true, now: '2026-12-10T18:00:00.000Z',
      waitingAvatars: [{ id: 'a', displayName: 'Ali' }, { id: 'b' }, { bad: 1 }, { id: 'c' }, { id: 'd' }],
    });
    expect(parsed?.status).toMatchObject({ chapterId: 'c3', waiting: 42, reminded: true });
    expect(parsed?.status.waitingAvatars.map(user => user.id)).toEqual(['a', 'b', 'c']);
    expect(parsed?.serverNow).toBe(Date.parse('2026-12-10T18:00:00.000Z'));
  });
  it('3 altı (null) ve eski sunucu (now yok); bozuk gövde null', () => {
    expect(parseNextChapterStatus({ chapterId: 'c3', waiting: null })).toEqual({
      status: { chapterId: 'c3', waiting: null, waitingAvatars: [], reminded: false }, serverNow: null,
    });
    expect(parseNextChapterStatus({ waiting: 4 })).toBeNull();
    expect(parseNextChapterStatus('x')).toBeNull();
  });
});

describe('withReminder', () => {
  const base = { chapterId: 'c', waiting: 42, waitingAvatars: [], reminded: false };
  it('görünen sayı ±1, aynı duruma ikinci çağrı değiştirmez', () => {
    const on = withReminder(base, true);
    expect([on.reminded, on.waiting]).toEqual([true, 43]);
    expect(withReminder(on, true)).toBe(on);
    expect(withReminder(on, false).waiting).toBe(42);
  });
  it('gizli sayı (3 altı) tahmin edilmez', () => {
    expect(withReminder({ ...base, waiting: null }, true).waiting).toBeNull();
  });
});

it('demo durumu: 42 kişi, üç avatar, kurulmamış', () => {
  expect(demoNextChapterStatus('demo-next')).toMatchObject({ waiting: 42, reminded: false });
});
