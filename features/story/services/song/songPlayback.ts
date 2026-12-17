import { store } from '@/store';
import type { SongPath } from '@/store/slices/preferencesSlice';
import type { ChapterSong } from '@/types';
import { trackSongPlay } from '../readerEvents';
import { openInAppleMusic, resolveAppleMusicUrl } from './appleMusicLink';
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
 * Bölüm şarkısını seçili yoldan çalar. Spotify ve "Apple Music'te aç" yalnız
 * bağlantı (Bluma'da çalmaz; açılırken Bluma'da çalan şarkı duraklar, yol değişmez). Apple Music MusicKit ile; yetki gerekiyorsa `connect` döner ve
 * çağıran AppleMusicConnect'i açar. YouTube üst çubuğun altındaki alanda,
 * gömülü oynatıcıyla çalar. Şarkı dosyası asla bizim sunucumuzdan çalmaz.
 */
export async function playChapterSong({ song, path, storyId, chapterId, source }: PlayParams): Promise<AppleMusicStart | 'opened'> {
  // Bağlantısı çözülemeyen şarkıda Apple Music bağlantısı yolu YouTube'a düşer (seçim değişmez).
  const linkMissing = path === 'appleMusicLink' && !resolveAppleMusicUrl(song);
  trackSongPlay(linkMissing ? 'youtube' : path, storyId, chapterId, source);
  if (path === 'spotify' || (path === 'appleMusicLink' && !linkMissing)) {
    // Okur şarkıyı başka uygulamada dinleyecek: Bluma'da çalan şarkı duraklar.
    if (store.getState().readerSong.nowPlaying?.status === 'playing') pauseSong();
    await (path === 'spotify' ? openInSpotify(song) : openInAppleMusic(song));
    return 'opened';
  }
  if (path === 'appleMusic') return startAppleMusic(song);
  // Başka yoldan çalan şarkı (Apple Music) YouTube ile üst üste çalmaz.
  if (store.getState().readerSong.nowPlaying?.path === 'appleMusic') stopSong();
  void startYouTube(song);
  return 'playing';
}
