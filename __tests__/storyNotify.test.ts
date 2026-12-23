import { setStoryNotify } from '@/features/story/services/storySubscriptions';
import { store } from '@/store';
import { setStoryMuted, setStorySubscribed } from '@/store/slices/authorScheduleSlice';

/**
 * Bölüm sonu anahtarı (`setStoryNotify`): abonelik + hikâye susturması birlikte,
 * iyimser, hatada geri alınır. Firestore ve susturma yazımı sahte.
 */
const mockWrites: string[] = [];
const mockFail = { mute: false, subscription: false };

jest.mock('@/store', () => {
  const { configureStore: configure } = jest.requireActual('@reduxjs/toolkit');
  const reducer = jest.requireActual('@/store/slices/authorScheduleSlice').default;
  const auth = (state = { user: { id: 'u1' }, isGuest: false }) => state;
  return { store: configure({ reducer: { authorSchedule: reducer, auth } }) };
});
jest.mock('@/utils/logger', () => ({ logger: { warn: jest.fn(), debug: jest.fn() } }));
jest.mock('@/features/story/services/storyMutes', () => ({
  loadStoryMute: jest.fn(),
  writeStoryMute: jest.fn(async (_user: string, storyId: string, muted: boolean) => {
    mockWrites.push(`mute:${storyId}:${muted}`);
    if (mockFail.mute) throw new Error('izin yok');
  }),
}));
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(),
  getDoc: jest.fn(),
  serverTimestamp: jest.fn(() => 'ts'),
  doc: jest.fn((_db: unknown, ...path: string[]) => path.join('/')),
  setDoc: jest.fn(async (ref: string, data: { src: string }) => {
    mockWrites.push(`set:${ref}:${data.src}`);
    if (mockFail.subscription) throw new Error('ağ yok');
  }),
  deleteDoc: jest.fn(async (ref: string) => {
    mockWrites.push(`delete:${ref}`);
    if (mockFail.subscription) throw new Error('ağ yok');
  }),
}));

const state = (storyId: string) => {
  const { subscribed, muted } = store.getState().authorSchedule;
  return { subscribed: subscribed[storyId], muted: muted[storyId] };
};
const seed = (storyId: string, subscribed: boolean, muted: boolean) => {
  store.dispatch(setStorySubscribed({ storyId, subscribed }));
  store.dispatch(setStoryMuted({ storyId, muted }));
};

beforeEach(() => {
  mockWrites.length = 0;
  mockFail.mute = false;
  mockFail.subscription = false;
});

describe('setStoryNotify', () => {
  it('kapatınca: susturma açılır, abonelik silinir (store anında)', async () => {
    seed('s1', true, false);
    const done = setStoryNotify('s1', false, 'chapter_end');
    expect(state('s1')).toEqual({ subscribed: false, muted: true });
    await expect(done).resolves.toBe(true);
    expect(mockWrites).toEqual(['mute:s1:true', 'delete:stories/s1/subscribers/u1']);
  });

  it('tekrar açınca: susturma kalkar, abonelik yazılır', async () => {
    seed('s2', false, true);
    await expect(setStoryNotify('s2', true, 'chapter_end')).resolves.toBe(true);
    expect(state('s2')).toEqual({ subscribed: true, muted: false });
    expect(mockWrites).toEqual(['mute:s2:false', 'set:stories/s2/subscribers/u1:chapter_end']);
  });

  it('susturulmamış hikâyede açarken susturmaya dokunmaz', async () => {
    seed('s3', false, false);
    await setStoryNotify('s3', true, 'chapter_end');
    expect(mockWrites).toEqual(['set:stories/s3/subscribers/u1:chapter_end']);
  });

  it('menüden susturulmuş aboneyi açarken yalnız susturma kalkar', async () => {
    seed('s4', true, true);
    await setStoryNotify('s4', true, 'chapter_end');
    expect(mockWrites).toEqual(['mute:s4:false']);
    expect(state('s4')).toEqual({ subscribed: true, muted: false });
  });

  it('susturma yazılamazsa ikisi de geri alınır, abonelik silinmez', async () => {
    seed('s5', true, false);
    mockFail.mute = true;
    await expect(setStoryNotify('s5', false, 'chapter_end')).resolves.toBe(false);
    expect(state('s5')).toEqual({ subscribed: true, muted: false });
    expect(mockWrites).toEqual(['mute:s5:true']);
  });

  it('abonelik yazılamazsa yalnız abonelik geri alınır (susturma doğru kalır)', async () => {
    seed('s6', true, false);
    mockFail.subscription = true;
    await expect(setStoryNotify('s6', false, 'chapter_end')).resolves.toBe(false);
    expect(state('s6')).toEqual({ subscribed: true, muted: true });
  });
});
