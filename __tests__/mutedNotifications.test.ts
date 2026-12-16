import { mutedPeriodUnread, unreadNotificationCount, visibleNotifications } from '@/features/notifications/utils/mutedNotifications';
import { selectUnreadNotificationCount, selectVisibleNotifications } from '@/store/slices/notificationSlice';
import type { Notification } from '@/types';

const note = (id: string, type: Notification['type'], storyId?: string, isRead = false) =>
  ({ id, userId: 'okur', senderId: 'yazar', type, title: '', message: '', isRead,
    ...(storyId ? { data: { storyId } } : {}) }) as Notification;

const items = [
  note('a', 'new_chapter', 'sus'),
  note('b', 'premiere_started', 'sus'),
  note('c', 'chapter_postponed', 'sus'),
  note('d', 'chapter_reminder', 'sus'),
  note('e', 'poll_result', 'sus'),
  note('f', 'new_chapter', 'acik'),
  note('g', 'like', 'sus'),
  note('h', 'follow'),
  note('i', 'new_chapter', 'sus', true),
];

it('susturulan hikâyenin yeni bölüm, prömiyer, ertelendi bildirimleri yok; Hatırlat ve Haber ver kalır', () => {
  expect(visibleNotifications(items, ['sus']).map(item => item.id)).toEqual(['d', 'e', 'f', 'g', 'h']);
});

it('susturma yoksa aynı dizi döner (gereksiz yeniden çizim yok)', () => {
  expect(visibleNotifications(items, [])).toBe(items);
});

it('okunmamış rozeti listeyle aynı süzgeçten geçer', () => {
  expect(unreadNotificationCount(items, [])).toBe(8);
  expect(unreadNotificationCount(items, ['sus'])).toBe(5);
});

it('seçiciler ham listeyi ve susturma kaydını birlikte okur, aynı girdide aynı sonucu verir', () => {
  const state = { notification: { notifications: items, mutedStoryIds: ['sus'] } } as never;
  expect(selectVisibleNotifications(state)).toBe(selectVisibleNotifications(state));
  expect(selectVisibleNotifications(state)).toHaveLength(5);
  expect(selectUnreadNotificationCount(state)).toBe(5);
});

describe('mutedPeriodUnread (susturma kalkarken okundu işaretlenecekler)', () => {
  const at = (item: Notification, createdAt: number | null) => ({ ...item, createdAt: createdAt === null ? null : { toMillis: () => createdAt } });
  const MUTED_AT = 1_000;
  const timed = [
    at(note('a', 'new_chapter', 'sus'), 1_500),
    at(note('b', 'premiere_started', 'sus'), 2_000),
    at(note('c', 'chapter_postponed', 'sus'), 1_000),
    at(note('d', 'chapter_reminder', 'sus'), 1_500),
    at(note('e', 'new_chapter', 'sus'), 500),
    at(note('f', 'new_chapter', 'acik'), 1_500),
    at(note('i', 'new_chapter', 'sus', true), 1_500),
    at(note('p', 'new_chapter', 'sus'), null),
  ];

  it('yalnız o hikâyenin susturulan türlerinden, okunmamış ve susturmadan sonra gelenler', () => {
    expect(mutedPeriodUnread(timed, 'sus', MUTED_AT)).toEqual(['a', 'b', 'c', 'p']);
  });

  it('susturmadan önce gelen (e), Hatırlat (d), başka hikâye (f) ve okunmuş (i) dokunulmaz', () => {
    const ids = mutedPeriodUnread(timed, 'sus', MUTED_AT);
    ['d', 'e', 'f', 'i'].forEach(id => expect(ids).not.toContain(id));
  });

  it('susturma zamanı bilinmiyorsa bu türlerin okunmamışlarının hepsi', () => {
    expect(mutedPeriodUnread(timed, 'sus', 0)).toEqual(['a', 'b', 'c', 'e', 'p']);
  });
});
