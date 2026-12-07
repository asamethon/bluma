import { store } from '@/store';
import type { SongPath } from '@/store/slices/preferencesSlice';
import { setSongRequest } from '@/store/slices/readerAudioSlice';
import type { ChapterSong } from '@/types';
import { trackSongPlay } from '../readerEvents';
import { openInSpotify } from './spotifyLink';

type PlayParams = {
  song: ChapterSong;
  path: SongPath;
  storyId: string;
  chapterId: string;
  source: 'card' | 'panel' | 'music_bar';
};

/**
 * Bölüm şarkısını seçili yoldan çalar. Spotify yalnız bağlantı (Bluma'da
 * çalmaz). Apple Music ve YouTube isteği store'a yazılır; oynatıcılar
 * (PR 3.7, 3.8) bunu dinler. Şarkı dosyası asla bizim sunucumuzdan çalmaz.
 */
export async function playChapterSong({ song, path, storyId, chapterId, source }: PlayParams) {
  trackSongPlay(path, storyId, chapterId, source);
  if (path === 'spotify') {
    await openInSpotify(song);
    return;
  }
  store.dispatch(setSongRequest({ trackId: song.trackId, path }));
}
