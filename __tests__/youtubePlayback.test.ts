import { store } from '@/store';
import { stopSong } from '@/features/story/services/song/songControls';
import { findYouTubeVideo, reportUnplayableVideo } from '@/features/story/services/song/youtubeApi';
import { attachYouTubePlayer } from '@/features/story/services/song/youtubePlayer';
import {
  closeYouTube, dismissYouTube, onYouTubeMessage, pauseYouTubeForBackground, resumeYouTube, setYouTubeSize, startYouTube,
} from '@/features/story/services/song/youtubePlayback';
import { YT_PLAYER_HTML, ytPlayerUrl } from '@/features/story/services/song/ytPlayerHtml';
import type { ChapterSong } from '@/types';
import { logEvent } from '@react-native-firebase/analytics';

jest.mock('@/store', () => {
  const { configureStore } = jest.requireActual('@reduxjs/toolkit');
  const readerSong = jest.requireActual('@/store/slices/readerSongSlice').default;
  return { store: configureStore({ reducer: { readerSong } }) };
});
jest.mock('@/features/story/services/song/youtubeApi', () => ({ findYouTubeVideo: jest.fn(), reportUnplayableVideo: jest.fn() }));
jest.mock('@/features/devtools/utils/internalBuild', () => ({ isInternalBuild: false }));
jest.mock('@/modules/bluma-music-kit', () => ({ isMusicKitAvailable: false, musicKit: {} }));
jest.mock('@/utils/logger', () => ({ logger: { debug: jest.fn() } }));
jest.mock('@react-native-firebase/analytics', () => ({ getAnalytics: jest.fn(), logEvent: jest.fn(async () => {}) }));

const SONG: ChapterSong = {
  provider: 'itunes', trackId: 847718927, title: 'Gymnopédie No. 1', artist: 'Erik Satie',
  artworkUrl: '', durationMs: 190981, appleMusicUrl: null, storefront: 'tr',
};
const injected: string[] = [];
const state = () => store.getState().readerSong;
const events = () => jest.mocked(logEvent).mock.calls.filter(([, name]) => name === 'youtube_area').map(([, , params]) => params);
const matched = () => jest.mocked(findYouTubeVideo).mockResolvedValueOnce({ status: 'matched', videoId: 'dQw4w9WgXcQ' });

beforeEach(() => {
  jest.clearAllMocks();
  injected.length = 0;
  stopSong();
  attachYouTubePlayer({ injectJavaScript: script => injected.push(script) });
});

describe('YouTube müzik alanı', () => {
  it('eşleşince hazır; oynatıcı hazır olunca çalar, durum ve konum iletilerden gelir', async () => {
    matched();
    await startYouTube(SONG);
    expect(state().youtube).toMatchObject({ phase: 'ready', videoId: 'dQw4w9WgXcQ', size: 'compact' });
    expect(events()).toEqual([{ action: 'open', result: 'ok' }]);
    onYouTubeMessage('ready');
    expect(injected).toEqual(['window.bluma && window.bluma.play(); true;']);
    onYouTubeMessage('state:1');
    onYouTubeMessage('time:21:212');
    expect(state().nowPlaying?.status).toBe('playing');
    expect(state().progress).toEqual({ time: 21, duration: 212 });
  });

  it.each([
    ['queued', 'queued'], ['no_match', 'no_match'], ['error', 'error'],
  ] as const)('%s yanıtında alan tek satır açıklamaya iner, şarkı çalmaz', async (status, phase) => {
    jest.mocked(findYouTubeVideo).mockResolvedValueOnce({ status });
    await startYouTube(SONG);
    expect(state().youtube?.phase).toBe(phase);
    expect(state().nowPlaying).toBeNull();
    expect(events()).toEqual([{ action: 'open', result: status }]);
    dismissYouTube();
    expect(state().youtube).toBeNull();
  });

  const flush = () => new Promise<void>(resolve => setImmediate(() => resolve()));

  it('gömmeye izin verilmeyen video (150) sunucuya bildirilir, sıradaki adayla çalmaya devam eder', async () => {
    matched();
    await startYouTube(SONG);
    onYouTubeMessage('state:1');
    jest.mocked(reportUnplayableVideo).mockResolvedValueOnce({ status: 'matched', videoId: 'Tq0c-sXRBAA' });
    onYouTubeMessage('error:150');
    await flush();
    expect(reportUnplayableVideo).toHaveBeenCalledWith(SONG.trackId, 'dQw4w9WgXcQ');
    expect(state().youtube).toMatchObject({ phase: 'ready', videoId: 'Tq0c-sXRBAA' });
    expect(state().nowPlaying?.status).toBe('loading');
    expect(events().at(-1)).toEqual({ action: 'skip', result: 'ok' });
  });

  it('aday kalmadıysa "burada çalınamıyor" yedeğine iner; çalan şarkı kalmaz', async () => {
    matched();
    await startYouTube(SONG);
    jest.mocked(reportUnplayableVideo).mockResolvedValueOnce({ status: 'unplayable' });
    onYouTubeMessage('error:101');
    await flush();
    expect(state().youtube?.phase).toBe('unplayable');
    expect(state().nowPlaying).toBeNull();
    expect(events().at(-1)).toEqual({ action: 'skip', result: 'unplayable' });
  });

  it('sunucu unplayable derse açılışta yedek gösterilir', async () => {
    jest.mocked(findYouTubeVideo).mockResolvedValueOnce({ status: 'unplayable' });
    await startYouTube(SONG);
    expect(state().youtube?.phase).toBe('unplayable');
    expect(events()).toEqual([{ action: 'open', result: 'unplayable' }]);
  });

  it('arka plana geçişte video bırakılır (kilit ekranında oynatıcı kalmaz), "Devam et" kalınan yerden çalar', async () => {
    matched();
    await startYouTube(SONG);
    onYouTubeMessage('state:1');
    onYouTubeMessage('time:42:213');
    pauseYouTubeForBackground();
    expect(state().youtube?.backgroundStopped).toBe(true);
    expect(state().nowPlaying?.status).toBe('paused');
    expect(injected.at(-1)).toContain('stop()');
    // Durdurulan oynatıcı 0 bildirir; kalınan yer korunur.
    onYouTubeMessage('time:0:213');
    expect(state().progress.time).toBe(42);
    resumeYouTube();
    expect(state().youtube?.backgroundStopped).toBe(false);
    expect(injected.slice(-2)).toEqual([expect.stringContaining('seek(42)'), expect.stringContaining('play()')]);
    expect(events().at(-1)).toEqual({ action: 'resume' });
  });

  it('duraklatılmışsa arka plan "Devam et" göstermez', async () => {
    matched();
    await startYouTube(SONG);
    onYouTubeMessage('state:2');
    pauseYouTubeForBackground();
    expect(state().youtube?.backgroundStopped).toBe(false);
  });

  it('büyüt, küçült, kapat: kapalı satırdan "Çal" oynatıcıyı geri takar, kalınan yerden çalar', async () => {
    matched();
    await startYouTube(SONG);
    onYouTubeMessage('state:1');
    onYouTubeMessage('time:88:213');
    setYouTubeSize('wide');
    expect(state().youtube?.size).toBe('wide');
    setYouTubeSize('compact');
    closeYouTube();
    expect(state().youtube?.size).toBe('closed');
    expect(state().nowPlaying?.status).toBe('paused');
    resumeYouTube();
    expect(state().youtube?.size).toBe('compact');
    expect(state().nowPlaying?.status).toBe('loading');
    onYouTubeMessage('ready');
    // Yeniden takılan oynatıcı kalınan saniyeden sürer.
    expect(injected.slice(-2)).toEqual([expect.stringContaining('seek(88)'), expect.stringContaining('play()')]);
    expect(events().map(event => event?.action)).toEqual(['open', 'expand', 'shrink', 'close']);
  });

  it('aynı şarkıya yeniden ▶: sunucuya tekrar gitmez, çalar', async () => {
    matched();
    await startYouTube(SONG);
    onYouTubeMessage('state:2');
    await startYouTube(SONG);
    expect(findYouTubeVideo).toHaveBeenCalledTimes(1);
    expect(injected.at(-1)).toContain('play()');
  });

  it('hikâyeden çıkış alanı kapatır', async () => {
    matched();
    await startYouTube(SONG);
    stopSong();
    expect(state().youtube).toBeNull();
    expect(state().nowPlaying).toBeNull();
  });
});

describe('yt-player.html', () => {
  it("Hosting'deki sayfa uygulamadaki yedek kopyayla birebir aynı", () => {
    const fs = jest.requireActual('node:fs');
    expect(fs.readFileSync('public/yt-player.html', 'utf8')).toBe(YT_PLAYER_HTML);
  });

  it('video kimliği adrese kodlanır', () => {
    expect(ytPlayerUrl('dQw4w9WgXcQ')).toBe('https://bluma-dc10e.web.app/yt-player.html?v=dQw4w9WgXcQ');
  });
});
