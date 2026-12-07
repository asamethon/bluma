import { store } from '@/store';
import { setNowPlaying, setYouTubeArea } from '@/store/slices/readerSongSlice';
import { pauseAppleMusic, resumeAppleMusic, stopAppleMusic } from './appleMusicPlayback';
import { pauseYouTube, resumeYouTube } from './youtubePlayback';

/**
 * Kart, MusicBar ve Ses panelinin ⏸ / ▶ düğmeleri ve hikâyeden çıkış: çalan
 * şarkının yoluna göre Apple Music ya da YouTube'a gider.
 */
export function pauseSong() {
  const path = store.getState().readerSong.nowPlaying?.path;
  if (path === 'appleMusic') pauseAppleMusic();
  else if (path === 'youtube') pauseYouTube();
}

export function resumeSong() {
  const path = store.getState().readerSong.nowPlaying?.path;
  if (path === 'appleMusic') resumeAppleMusic();
  else if (path === 'youtube') resumeYouTube();
}

/** Şarkı durur, YouTube alanı kapanır (hikâyeden çıkış, yol değişimi). */
export function stopSong() {
  const { nowPlaying, youtube } = store.getState().readerSong;
  if (nowPlaying?.path === 'appleMusic') stopAppleMusic();
  if (nowPlaying) store.dispatch(setNowPlaying(null));
  if (youtube) store.dispatch(setYouTubeArea(null));
}
