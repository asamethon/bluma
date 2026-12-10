import { store } from '@/store';
import { readerPreferenceActions } from '@/store/readerPreferences';
import { setAppleMusicFake, type AppleMusicFake } from '@/store/slices/readerSongSlice';
import { connectAppleMusic, startAppleMusic } from '@/features/story/services/song/appleMusicPlayback';
import { pauseSong, stopSong } from '@/features/story/services/song/songControls';
import { resetFakeMusicKit } from '@/features/story/services/song/fakeMusicKit';
import { changeSongPath } from '@/features/story/services/song/songPath';
import { playChapterSong } from '@/features/story/services/song/songPlayback';
import { formatSongProgress, formatSongTime } from '@/features/story/utils/songTime';
import type { ChapterSong } from '@/types';
import { logEvent } from '@react-native-firebase/analytics';

jest.mock('@/store', () => {
  const { configureStore } = jest.requireActual('@reduxjs/toolkit');
  const readerSong = jest.requireActual('@/store/slices/readerSongSlice').default;
  return { store: configureStore({ reducer: { readerSong } }) };
});
jest.mock('@/store/readerPreferences', () => ({ readerPreferenceActions: { setSongPath: jest.fn(async () => {}) } }));
jest.mock('@/features/devtools/utils/internalBuild', () => ({ isInternalBuild: true }));
jest.mock('@/modules/bluma-music-kit', () => ({ isMusicKitAvailable: false, musicKit: {} }));
jest.mock('react-native', () => ({ Linking: { openURL: jest.fn(async () => true) } }));
jest.mock('@/features/story/services/song/youtubeApi', () => ({ findYouTubeVideo: jest.fn(async () => ({ status: 'matched', videoId: 'dQw4w9WgXcQ' })) }));
jest.mock('@/utils/logger', () => ({ logger: { debug: jest.fn() } }));
jest.mock('@react-native-firebase/analytics', () => ({ getAnalytics: jest.fn(), logEvent: jest.fn(async () => {}) }));

const SONG: ChapterSong = {
  provider: 'itunes', trackId: 847718927, title: 'Gymnopédie No. 1', artist: 'Erik Satie',
  artworkUrl: '', durationMs: 190981, appleMusicUrl: null, storefront: 'tr',
};

function fake(mode: AppleMusicFake) {
  resetFakeMusicKit(mode);
  store.dispatch(setAppleMusicFake(mode));
}
const song = () => store.getState().readerSong;
const events = () => jest.mocked(logEvent).mock.calls.map(([, name, params]) => [name, params]);

beforeEach(() => {
  jest.clearAllMocks();
  stopSong();
});

describe('Apple Music yolu (sahte istemciyle)', () => {
  it('izin yoksa önce bağlama açıklaması ister, izin verilince çalar', async () => {
    fake('connect');
    expect(await startAppleMusic(SONG)).toBe('connect');
    expect(song().nowPlaying).toBeNull();
    expect(await connectAppleMusic(SONG)).toBe('playing');
    expect(song().nowPlaying).toMatchObject({ trackId: 847718927, path: 'appleMusic' });
    expect(events()).toContainEqual(['apple_music_auth', { result: 'authorized' }]);
    // Sonraki bölümün ▶'i yetkiyi yeniden saymaz (oturum başına bir kez, PR 3.15).
    stopSong();
    jest.clearAllMocks();
    expect(await startAppleMusic(SONG)).toBe('playing');
    expect(events().filter(([name]) => name === 'apple_music_auth')).toEqual([]);
  });

  it('izin reddedilirse YouTube yoluna geçer ve not bırakır', async () => {
    fake('connectDeny');
    expect(await connectAppleMusic(SONG)).toBe('fallback');
    expect(readerPreferenceActions.setSongPath).toHaveBeenCalledWith('youtube');
    expect(song().notice).toEqual({ trackId: 847718927, reason: 'denied' });
    expect(events()).toContainEqual(['song_path_select', { path: 'youtube', src: 'fallback' }]);
  });

  it.each([
    ['noSubscription', 'no_subscription'],
    ['notInRegion', 'not_in_region'],
  ] as const)('%s → YouTube notu (%s)', async (mode, reason) => {
    fake(mode);
    expect(await startAppleMusic(SONG)).toBe('fallback');
    expect(song().notice).toEqual({ trackId: 847718927, reason });
    expect(song().nowPlaying).toBeNull();
    expect(events()).toContainEqual(['apple_music_auth', { result: reason }]);
  });

  it('çalar, duraklar; hikâyeden çıkınca durur ve not temizlenir', async () => {
    fake('ok');
    store.dispatch({ type: 'readerSong/setMusicNotice', payload: { trackId: 1, reason: 'denied' } });
    expect(await startAppleMusic(SONG)).toBe('playing');
    expect(song().notice).toBeNull();
    pauseSong();
    expect(song().nowPlaying?.status).toBe('paused');
    stopSong();
    expect(song().nowPlaying).toBeNull();
  });
});

describe('şarkı süresi', () => {
  it('m:ss biçimi', () => {
    expect(formatSongTime(94.7)).toBe('1:34');
    expect(formatSongTime(-3)).toBe('0:00');
    expect(formatSongProgress(94, 222)).toBe('1:34 / 3:42');
    expect(formatSongProgress(5, 0)).toBe('0:05');
  });
});

describe('dinleme yolu değişince', () => {
  it("Spotify'a geçiş Apple Music'te çalan şarkıyı durdurur; aynı yola dönüş dokunmaz", async () => {
    fake('ok');
    expect(await startAppleMusic(SONG)).toBe('playing');
    await changeSongPath('appleMusic', 'settings');
    expect(song().nowPlaying?.status).toBe('playing');
    await changeSongPath('spotify', 'settings');
    expect(song().nowPlaying).toBeNull();
    expect(readerPreferenceActions.setSongPath).toHaveBeenLastCalledWith('spotify');
  });

  it("tek seferlik Spotify bağlantısı yolu değiştirmez, çalan şarkıyı duraklatır", async () => {
    fake('ok');
    await startAppleMusic(SONG);
    jest.mocked(readerPreferenceActions.setSongPath).mockClear();
    await playChapterSong({ song: SONG, path: 'spotify', storyId: 's1', chapterId: 'c1', source: 'card' });
    expect(song().nowPlaying?.status).toBe('paused');
    expect(readerPreferenceActions.setSongPath).not.toHaveBeenCalled();
  });
});
