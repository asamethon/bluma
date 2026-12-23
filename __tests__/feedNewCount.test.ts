import { configureStore } from '@reduxjs/toolkit';
import { feedActions } from '@/features/feed/services/feedActions';
import { feedApi } from '@/features/feed/services/feedApi';
import type { FeedItem } from '@/features/feed/types';
import { store } from '@/store';
import { feedReset } from '@/store/slices/feedSlice';

jest.mock('@/store', () => {
  const toolkit = jest.requireActual<{ configureStore: typeof configureStore }>('@reduxjs/toolkit');
  const slice = jest.requireActual<{ default: never }>('@/store/slices/feedSlice');
  return { store: toolkit.configureStore({ reducer: { feed: slice.default } }) };
});
jest.mock('@/utils/logger', () => ({ logger: { debug: jest.fn() } }));
jest.mock('@/features/feed/services/threadActions', () => ({ threadActions: {} }));
jest.mock('@/features/feed/services/feedEvents', () => ({ trackFeedPostCreate: jest.fn() }));
jest.mock('@/features/feed/services/feedApi', () => ({
  feedApi: { forYou: jest.fn(), following: jest.fn(), newCount: jest.fn() },
}));

const api = jest.mocked(feedApi);
const at = (time: string) => `2026-12-24T${time}.000Z`;
const item = (id: string, createdAt: string) =>
  ({ type: 'post', key: `p:${id}`, post: { id, createdAt, author: { id: 'ece' }, tags: [] } }) as unknown as FeedItem;

/**
 * Sahte sunucu: `all` akış sırasında (skor); en yeni öğe ilk sayfanın dışında
 * olabilir. new-count, `since`'ten yeni her öğeyi sayar (konumuna bakmadan).
 */
let all: { id: string; createdAt: string }[] = [];
let clock = '';
const PAGE = 2;

const sinceOf = () => api.newCount.mock.calls.at(-1)?.[1];
const poll = async (tab: 'for_you' | 'following' = 'for_you') => {
  await feedActions.refreshNewCount(tab);
  return store.getState().feed.newCounts[tab]?.count ?? 0;
};

beforeEach(() => {
  jest.clearAllMocks();
  store.dispatch(feedReset());
  const page = async ({ cursor }: { cursor?: string | null }) => {
    const start = Number(cursor ?? 0);
    const next = start + PAGE;
    return {
      items: all.slice(start, next).map(row => item(row.id, row.createdAt)),
      nextCursor: next < all.length ? String(next) : null,
    };
  };
  api.forYou.mockImplementation(async query => ({ ...(await page(query)), loadedAt: clock || null }));
  api.following.mockImplementation(page);
  api.newCount.mockImplementation(async (_tab, since) => ({
    count: all.filter(row => row.createdAt > since).length, capped: false, authors: [],
  }));
  // Gece 03:00'te yayınlanan bölüm (olay kartı), daha eski gönderilerin altında: 2. sayfada.
  all = [
    { id: 'g1', createdAt: at('01:00:00') }, { id: 'g2', createdAt: at('00:30:00') },
    { id: 'olay', createdAt: at('03:00:00') },
  ];
  clock = at('04:00:00');
});

describe('yeni gönderi balonu: en yeni öğe ilk sayfanın dışında', () => {
  it('kaydırılmışken: yenilemeden sonra balon 0 kalır', async () => {
    await feedActions.refreshTab('for_you');
    feedActions.setScrolled('for_you', true);
    expect(store.getState().feed.lists.forYou.newestAt).toBe(at('01:00:00'));
    expect(await poll()).toBe(0);
    expect(sinceOf()).toBe(at('04:00:00'));
  });

  it('liste başındayken: yoklama listeyi boşuna yenilemez', async () => {
    await feedActions.refreshTab('for_you');
    await poll();
    await poll();
    expect(api.forYou).toHaveBeenCalledTimes(1);
  });

  it('yüklemeden sonra gelen gönderi sayılır; yenileyince balon yine 0', async () => {
    await feedActions.refreshTab('for_you');
    feedActions.setScrolled('for_you', true);
    all = [{ id: 'yeni', createdAt: at('04:00:30') }, ...all];
    expect(await poll()).toBe(1);
    clock = at('04:01:00');
    await feedActions.refreshTab('for_you');
    expect(await poll()).toBe(0);
  });

  it('sonraki sayfa yükleme anını ilerletmez: arada gelen gönderi kaybolmaz', async () => {
    await feedActions.refreshTab('for_you');
    feedActions.setScrolled('for_you', true);
    clock = at('04:10:00');
    await feedActions.loadList('forYou', cursor => feedApi.forYou({ cursor }), 'more');
    expect(store.getState().feed.lists.forYou.keys).toContain('p:olay');
    all = [{ id: 'arada', createdAt: at('04:05:00') }, ...all];
    expect(await poll()).toBe(1);
  });

  it('en yeni öğe yükleme anından yeniyse o kullanılır (saniyeye yuvarlı sunucu saati)', async () => {
    all = [{ id: 'g0', createdAt: '2026-12-24T04:00:00.700Z' }];
    await feedActions.refreshTab('for_you');
    expect(await poll()).toBe(0);
    expect(sinceOf()).toBe('2026-12-24T04:00:00.700Z');
  });

  it('sunucu saati yoksa ve Takip’te eskisi gibi: en yeni öğenin zamanı', async () => {
    clock = '';
    await feedActions.refreshTab('for_you');
    await poll();
    expect(sinceOf()).toBe(at('01:00:00'));
    await feedActions.refreshTab('following');
    await poll('following');
    expect(sinceOf()).toBe(at('01:00:00'));
  });
});
