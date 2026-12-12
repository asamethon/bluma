import type { ChapterSong } from '@/types';
import { Linking } from 'react-native';

/**
 * "Apple Music'te aç": şarkının iTunes bağlantısı (iOS'ta Müzik uygulamasında
 * açılır), yoksa Apple Music web araması. MusicKit ya da abonelik gerekmez.
 */
export function appleMusicUrl(song: Pick<ChapterSong, 'title' | 'artist' | 'appleMusicUrl'>) {
  if (song.appleMusicUrl) return song.appleMusicUrl;
  const query = `${song.artist} ${song.title}`.replace(/\s+/g, ' ').trim();
  return `https://music.apple.com/search?term=${encodeURIComponent(query)}`;
}

export async function openInAppleMusic(song: Pick<ChapterSong, 'title' | 'artist' | 'appleMusicUrl'>) {
  try {
    await Linking.openURL(appleMusicUrl(song));
    return true;
  } catch {
    return false;
  }
}
