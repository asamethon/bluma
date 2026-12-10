import presenceReducer, { liveReadersReceived } from '@/store/slices/presenceSlice';
import {
  createHeartbeat, liveReaderIdsKey, LIVE_READERS_MAX_IDS, parseLiveReaderCounts,
} from '@/features/presence/utils/liveReaders';

describe('liveReaderIdsKey', () => {
  it('tekil, boşsuz, sırayı korur ve 50 ile sınırlar', () => {
    expect(liveReaderIdsKey(['b', 'a', undefined, 'b', '', null, 'c'])).toBe('b,a,c');
    expect(liveReaderIdsKey(['x,y', 'z'])).toBe('z');
    const many = Array.from({ length: 70 }, (_, i) => `s${i}`);
    expect(liveReaderIdsKey(many).split(',')).toHaveLength(LIVE_READERS_MAX_IDS);
    expect(liveReaderIdsKey([])).toBe('');
  });
});

describe('parseLiveReaderCounts', () => {
  it('yalnız istenen ve eşiği (3) geçen tam sayılar', () => {
    const body = { counts: { a: 8, b: 2, c: 3, d: 'çok', e: 4.5, yabanci: 9 } };
    expect(parseLiveReaderCounts(body, ['a', 'b', 'c', 'd', 'e'])).toEqual({ a: 8, c: 3 });
    expect(parseLiveReaderCounts(null, ['a'])).toEqual({});
    expect(parseLiveReaderCounts({ counts: [] }, ['a'])).toEqual({});
  });
});

describe('presenceSlice', () => {
  it('sorulup yanıtta olmayan hikâye düşer, sorulmayan kalır', () => {
    let state = presenceReducer(undefined, liveReadersReceived({ ids: ['a', 'b'], counts: { a: 5, b: 4 } }));
    state = presenceReducer(state, liveReadersReceived({ ids: ['c'], counts: { c: 3 } }));
    state = presenceReducer(state, liveReadersReceived({ ids: ['a'], counts: {} }));
    expect(state.counts).toEqual({ b: 4, c: 3 });
  });
});

describe('createHeartbeat', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const setup = (offline = false) => {
    const calls: string[] = [];
    let isOffline = offline;
    const heartbeat = createHeartbeat({
      beat: async () => { calls.push('beat'); },
      leave: async () => { calls.push('leave'); },
      isOffline: () => isOffline,
      setTimer: (run, ms) => setTimeout(run, ms),
      clearTimer: timer => clearTimeout(timer as ReturnType<typeof setTimeout>),
    });
    return { calls, heartbeat, setOffline: (value: boolean) => { isOffline = value; } };
  };

  it('ilk sinyal 15 sn sonra, sonra 60 sn arayla', async () => {
    const { calls, heartbeat } = setup();
    heartbeat.resume();
    await jest.advanceTimersByTimeAsync(14_000);
    expect(calls).toEqual([]);
    await jest.advanceTimersByTimeAsync(1_000);
    expect(calls).toEqual(['beat']);
    await jest.advanceTimersByTimeAsync(60_000);
    expect(calls).toEqual(['beat', 'beat']);
    heartbeat.resume();
    await jest.advanceTimersByTimeAsync(30_000);
    expect(calls).toEqual(['beat', 'beat']);
  });

  it('durunca zamanlayıcı kesilir ve sinyal gittiyse çıkış bildirilir', async () => {
    const { calls, heartbeat } = setup();
    heartbeat.resume();
    heartbeat.pause();
    await jest.advanceTimersByTimeAsync(120_000);
    expect(calls).toEqual([]);
    heartbeat.resume();
    await jest.advanceTimersByTimeAsync(15_000);
    heartbeat.pause();
    heartbeat.pause();
    await jest.advanceTimersByTimeAsync(120_000);
    expect(calls).toEqual(['beat', 'leave']);
  });

  it('ağ yokken tur sessizce atlanır, ağ gelince sürer', async () => {
    const { calls, heartbeat, setOffline } = setup(true);
    heartbeat.resume();
    await jest.advanceTimersByTimeAsync(75_000);
    expect(calls).toEqual([]);
    setOffline(false);
    await jest.advanceTimersByTimeAsync(60_000);
    expect(calls).toEqual(['beat']);
  });

  it('istek düşse de (429, ağ) sonraki tur kurulur', async () => {
    let attempts = 0;
    const heartbeat = createHeartbeat({
      beat: async () => { attempts += 1; throw new Error('rate_limited'); },
      leave: async () => { throw new Error('çağrılmamalı'); },
      isOffline: () => false,
      setTimer: (run, ms) => setTimeout(run, ms),
      clearTimer: timer => clearTimeout(timer as ReturnType<typeof setTimeout>),
    });
    heartbeat.resume();
    await jest.advanceTimersByTimeAsync(75_000);
    expect(attempts).toBe(2);
    heartbeat.pause();
  });
});
