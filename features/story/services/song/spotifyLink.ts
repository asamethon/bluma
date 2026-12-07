import type { ChapterSong } from '@/types';
import { Linking } from 'react-native';

/**
 * "Spotify'da aç" (karar §0-2): API anahtarı yok, song.link yok. Önce uygulama
 * şeması, açılamazsa web araması. `canOpenURL` kullanılmaz (iOS'ta
 * `LSApplicationQueriesSchemes` ister, native değişiklik olurdu).
 */
export function spotifySearchUrls(song: Pick<ChapterSong, 'title' | 'artist'>) {
  const query = `${song.artist} ${song.title}`.replace(/\s+/g, ' ').trim();
  return {
    app: `spotify:search:${encodeURIComponent(query)}`,
    web: `https://open.spotify.com/search/${encodeURIComponent(query)}`,
  };
}

export async function openInSpotify(song: Pick<ChapterSong, 'title' | 'artist'>): Promise<'app' | 'web' | 'failed'> {
  const urls = spotifySearchUrls(song);
  try {
    await Linking.openURL(urls.app);
    return 'app';
  } catch {
    try {
      await Linking.openURL(urls.web);
      return 'web';
    } catch {
      return 'failed';
    }
  }
}
