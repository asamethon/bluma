import type { LoyalList } from '@/features/loyal/types';
import { feedReset } from '@/store/slices/feedSlice';
import reducer, {
  badgesFailed, badgesReceived, listFailed, listReceived, listRequested, loyalCleared,
} from '@/store/slices/loyalSlice';

const list: LoyalList = {
  readers: [{ user: { id: 'ece', username: 'ece', displayName: 'Ece', profileImage: null }, rank: 1, chapters: 12, rereads: 0 }],
  me: { rank: 9, toGo: 3, listed: false },
};

describe('loyalSlice', () => {
  it('liste gelince hazır ve zaman damgalı', () => {
    const state = reducer(reducer(undefined, listRequested('s1')), listReceived({ storyId: 's1', list, at: 100 }));
    expect(state.lists.s1).toEqual({ status: 'ready', fetchedAt: 100, list });
  });

  it('yenilerken eski liste görünür kalır; hata eski listeyi silmez', () => {
    const ready = reducer(undefined, listReceived({ storyId: 's1', list, at: 100 }));
    const refreshing = reducer(ready, listRequested('s1'));
    expect(refreshing.lists.s1.list).toEqual(list);
    const failed = reducer(refreshing, listFailed({ storyId: 's1', at: 200 }));
    expect(failed.lists.s1).toEqual({ status: 'ready', fetchedAt: 200, list });
  });

  it('ilk istek hata verirse bölüm çizilmez (liste yok)', () => {
    const failed = reducer(reducer(undefined, listRequested('s2')), listFailed({ storyId: 's2', at: 50 }));
    expect(failed.lists.s2).toEqual({ status: 'error', fetchedAt: 50, list: null });
  });

  it('rozetler: hata eldekini korur', () => {
    const badge = { kind: 'loyal_reader' as const, story: { id: 's1', title: 'Son Tren', coverImage: null }, rank: 2 };
    const ready = reducer(undefined, badgesReceived({ userId: 'u1', items: [badge], at: 10 }));
    expect(reducer(ready, badgesFailed({ userId: 'u1', at: 20 })).badges.u1).toEqual({ status: 'error', fetchedAt: 20, items: [badge] });
  });

  it('gizlilik anahtarı ve çıkış her şeyi sıfırlar', () => {
    const ready = reducer(undefined, listReceived({ storyId: 's1', list, at: 100 }));
    expect(reducer(ready, loyalCleared())).toEqual({ lists: {}, badges: {} });
    expect(reducer(ready, feedReset())).toEqual({ lists: {}, badges: {} });
  });
});
