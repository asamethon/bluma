import { store } from '@/store';
import { readerPreferenceActions } from '@/store/readerPreferences';
import type { SongPath } from '@/store/slices/preferencesSlice';
import { trackSongPathSelect } from '../readerEvents';
import { stopSong } from './appleMusicPlayback';

type Source = Parameters<typeof trackSongPathSelect>[1];

/**
 * Kayıtlı dinleme yolunu değiştirir (dinleme yolu sayfası, Okuma Ayarları).
 * Bluma'da başka yoldan çalan şarkı durur: MusicBar ve kartın düğmesi artık
 * yeni yolu gösterir, eski yolun şarkısını sürdüremez.
 */
export function changeSongPath(path: SongPath, source: Source) {
  trackSongPathSelect(path, source);
  const now = store.getState().readerSong.nowPlaying;
  if (now && now.path !== path) stopSong();
  return readerPreferenceActions.setSongPath(path);
}
