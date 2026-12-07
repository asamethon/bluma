import { store } from '@/store';
import type { SongPath } from '@/store/slices/preferencesSlice';
import type { ChapterSong } from '@/types';
import { trackSongPlay } from '../readerEvents';
import { startAppleMusic, type AppleMusicStart } from './appleMusicPlayback';
import { pauseSong, stopSong } from './songControls';
import { openInSpotify } from './spotifyLink';
import { startYouTube } from './youtubePlayback';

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
 * çağıran AppleMusicConnect'i açar. YouTube üst çubuğun altındaki alanda,
 * gömülü oynatıcıyla çalar. Şarkı dosyası asla bizim sunucumuzdan çalmaz.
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
  // Başka yoldan çalan şarkı (Apple Music) YouTube ile üst üste çalmaz.
  if (store.getState().readerSong.nowPlaying?.path === 'appleMusic') stopSong();
  void startYouTube(song);
  return 'playing';
}
