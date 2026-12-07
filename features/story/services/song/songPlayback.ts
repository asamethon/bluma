import { store } from '@/store';
import type { SongPath } from '@/store/slices/preferencesSlice';
import { setMusicNotice, setNowPlaying } from '@/store/slices/readerSongSlice';
import type { ChapterSong } from '@/types';
import { trackSongPlay } from '../readerEvents';
import { pauseSong, startAppleMusic, type AppleMusicStart } from './appleMusicPlayback';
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
 * çalmaz; açılırken Bluma'da çalan şarkı duraklar, yol değişmez). Apple Music MusicKit ile; yetki gerekiyorsa `connect` döner ve
 * çağıran AppleMusicConnect'i açar. YouTube oynatıcısı PR 3.8'de; o zamana
 * kadar istek `pending` kalır. Şarkı dosyası asla bizim sunucumuzdan çalmaz.
 */
export async function playChapterSong({ song, path, storyId, chapterId, source }: PlayParams): Promise<AppleMusicStart | 'opened'> {
  trackSongPlay(path, storyId, chapterId, source);
  if (path === 'spotify') {
    // Okur şarkıyı başka uygulamada dinleyecek: Bluma'da çalan şarkı duraklar.
    if (store.getState().readerSong.nowPlaying?.status === 'playing') pauseSong();
    await openInSpotify(song);
    return 'opened';
  }
  if (path === 'appleMusic') return startAppleMusic(song);
  store.dispatch(setMusicNotice(null));
  store.dispatch(setNowPlaying({
    trackId: song.trackId, title: song.title, artist: song.artist, artworkUrl: song.artworkUrl,
    durationMs: song.durationMs, path: 'youtube', status: 'pending',
  }));
  return 'playing';
}
