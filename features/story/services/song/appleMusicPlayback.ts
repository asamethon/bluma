import { store } from '@/store';
import { readerPreferenceActions } from '@/store/readerPreferences';
import { setMusicNotice, setNowPlaying, setSongStatus, type MusicNoticeReason } from '@/store/slices/readerSongSlice';
import type { ChapterSong } from '@/types';
import { trackAppleMusicAuth, trackSongPathSelect } from '../readerEvents';
import { appleMusicClient } from './appleMusicClient';

export type AppleMusicStart = 'playing' | 'connect' | 'fallback';

/**
 * `apple_music_auth: authorized` oturum başına bir kez: yetkili okur her
 * bölümde ▶'e bastıkça yeniden sayılırsa yetki/ret oranı şişer (PR 3.15).
 */
const authReport = { authorized: false };

/**
 * Apple Music yolu (karar §10-8): yetki yoksa önce AppleMusicConnect açıklaması
 * (`connect`), reddedilirse / abonelik yoksa / bölgede yoksa kayıtlı yol
 * YouTube'a geçer ve kartın altında not çıkar (`fallback`).
 */
export async function startAppleMusic(song: ChapterSong): Promise<AppleMusicStart> {
  const client = appleMusicClient();
  const auth = await client.authorizationStatus();
  if (auth === 'notDetermined') return 'connect';
  if (auth !== 'authorized') return fallback(song, 'denied');
  return playAuthorized(song);
}

/** "Bağlan": sistem izni, sonra çal. */
export async function connectAppleMusic(song: ChapterSong): Promise<AppleMusicStart> {
  const auth = await appleMusicClient().requestAuthorization();
  if (auth !== 'authorized') return fallback(song, 'denied');
  return playAuthorized(song);
}

async function playAuthorized(song: ChapterSong): Promise<AppleMusicStart> {
  const client = appleMusicClient();
  const subscription = await client.subscriptionStatus();
  if (!subscription.canPlayCatalogContent) return fallback(song, 'no_subscription');
  if (!(await client.canPlay(String(song.trackId)))) return fallback(song, 'not_in_region');
  if (!authReport.authorized) {
    authReport.authorized = true;
    trackAppleMusicAuth('authorized');
  }
  store.dispatch(setMusicNotice(null));
  store.dispatch(setNowPlaying({
    trackId: song.trackId, title: song.title, artist: song.artist, artworkUrl: song.artworkUrl,
    durationMs: song.durationMs, path: 'appleMusic', status: 'loading',
  }));
  try {
    await client.play(String(song.trackId));
    markPlaying(song.trackId);
    return 'playing';
  } catch {
    store.dispatch(setNowPlaying(null));
    return fallback(song, 'error');
  }
}

function fallback(song: ChapterSong, reason: MusicNoticeReason): AppleMusicStart {
  if (reason !== 'error') trackAppleMusicAuth(reason);
  trackSongPathSelect('youtube', 'fallback');
  void readerPreferenceActions.setSongPath('youtube');
  store.dispatch(setMusicNotice({ trackId: song.trackId, reason }));
  return 'fallback';
}

/** MusicBar / kart ⏸ (Apple Music yolu; yönlendirme songControls'ta). */
export function pauseAppleMusic() {
  void appleMusicClient().pause();
  store.dispatch(setSongStatus('paused'));
}

/**
 * ▶ (duraklatılmışken): MusicKit modülünde `resume()` yok, şarkı baştan başlar
 * (docs/V4-KODLAMA-PLANI.md §5, bekleyen native değişiklik #1).
 */
export function resumeAppleMusic() {
  const now = store.getState().readerSong.nowPlaying;
  if (!now || now.path !== 'appleMusic') return;
  store.dispatch(setSongStatus('loading'));
  appleMusicClient().play(String(now.trackId))
    .then(() => markPlaying(now.trackId))
    .catch(() => store.dispatch(setNowPlaying(null)));
}

/**
 * play() çözüldüyse çalıyor: oynatıcının ilk "playing" olayı, oturum dinleyicisi
 * (useAppleMusicSession) daha abone olmadan gelebilir.
 */
function markPlaying(trackId: number) {
  const now = store.getState().readerSong.nowPlaying;
  if (now?.trackId === trackId && now.status === 'loading') store.dispatch(setSongStatus('playing'));
}

/** MusicKit'te ses seviyesi yok: kısma yerine durdurma. */
export function stopAppleMusic() {
  void appleMusicClient().stop();
}
