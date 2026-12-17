import { store } from '@/store';
import { playChapterSong } from '@/features/story/services/song/songPlayback';
import { openInSpotify, spotifySearchUrls } from '@/features/story/services/song/spotifyLink';
import type { ChapterSong } from '@/types';
import { Linking } from 'react-native';

jest.mock('react-native', () => ({ Linking: { openURL: jest.fn() } }));
jest.mock('@/store', () => {
  const { configureStore } = jest.requireActual('@reduxjs/toolkit');
  const readerSong = jest.requireActual('@/store/slices/readerSongSlice').default;
  return { store: configureStore({ reducer: { readerSong } }) };
});
jest.mock('@/features/story/services/song/youtubeApi', () => ({ findYouTubeVideo: jest.fn(async () => ({ status: 'matched', videoId: 'dQw4w9WgXcQ' })) }));
jest.mock('@/utils/logger', () => ({ logger: { debug: jest.fn() } }));
jest.mock('@/features/devtools/utils/internalBuild', () => ({ isInternalBuild: false }));
jest.mock('@/modules/bluma-music-kit', () => ({ isMusicKitAvailable: false, musicKit: {} }));
jest.mock('@react-native-firebase/analytics', () => ({ getAnalytics: jest.fn(), logEvent: jest.fn(async () => {}) }));

const SONG: ChapterSong = {
  provider: 'itunes', trackId: 847718927, title: 'Gymnopédie No. 1', artist: 'Erik  Satie',
  artworkUrl: '', durationMs: 190981, appleMusicUrl: null, storefront: 'tr',
};

beforeEach(() => jest.clearAllMocks());

describe("Spotify'da aç", () => {
  it('sanatçı + şarkıyla uygulama şeması ve web araması kurar (anahtarsız)', () => {
    expect(spotifySearchUrls(SONG)).toEqual({
      app: 'spotify:search:Erik%20Satie%20Gymnop%C3%A9die%20No.%201',
      web: 'https://open.spotify.com/search/Erik%20Satie%20Gymnop%C3%A9die%20No.%201',
    });
  });

  it('uygulama açılamazsa web aramasına düşer', async () => {
    jest.mocked(Linking.openURL).mockRejectedValueOnce(new Error('no app')).mockResolvedValueOnce(true);
    expect(await openInSpotify(SONG)).toBe('web');
    expect(jest.mocked(Linking.openURL).mock.calls.map(([url]) => url.split(':')[0])).toEqual(['spotify', 'https']);
  });
});

describe('bölüm şarkısını çalma', () => {
  it("Spotify yolu Bluma'da çalmaz, yalnız bağlantı açar", async () => {
    jest.mocked(Linking.openURL).mockResolvedValue(true);
    await playChapterSong({ song: SONG, path: 'spotify', storyId: 's1', chapterId: 'c1', source: 'card' });
    expect(Linking.openURL).toHaveBeenCalledTimes(1);
    expect(store.getState().readerSong.nowPlaying).toBeNull();
  });

  it("Apple Music bağlantısı yolu MusicKit'e dokunmaz, şarkının sayfasını açar", async () => {
    jest.mocked(Linking.openURL).mockResolvedValue(true);
    expect(await playChapterSong({ song: SONG, path: 'appleMusicLink', storyId: 's1', chapterId: 'c1', source: 'card' })).toBe('opened');
    expect(Linking.openURL).toHaveBeenCalledWith('https://music.apple.com/tr/song/847718927');
    expect(store.getState().readerSong.nowPlaying).toBeNull();
  });

  it('YouTube yolu alanı kompakt açar, video kimliği gelince oynatıcı hazır olur', async () => {
    await playChapterSong({ song: SONG, path: 'youtube', storyId: 's1', chapterId: 'c1', source: 'card' });
    await Promise.resolve();
    expect(store.getState().readerSong.nowPlaying).toMatchObject({ trackId: 847718927, path: 'youtube', status: 'loading' });
    expect(store.getState().readerSong.youtube).toMatchObject({ phase: 'ready', videoId: 'dQw4w9WgXcQ', size: 'compact' });
    expect(Linking.openURL).not.toHaveBeenCalled();
  });
});
