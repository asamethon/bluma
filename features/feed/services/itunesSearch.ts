import { getLocales } from 'expo-localization';
import type { FeedSong } from '../types';
import { toFeedSong, type ItunesTrack } from '../utils/itunesSong';

const LIMIT = 15;

/**
 * Şarkı arama istemcide yapılır: iTunes sınırı IP başına (~20/dk), sunucudan
 * geçerse bütün kullanıcılar tek IP'yi paylaşırdı (bkz. docs/V4-SPIKE-NOTLARI.md §3).
 */
export async function searchSongs(term: string, signal?: AbortSignal): Promise<FeedSong[]> {
  const country = (getLocales()[0]?.regionCode ?? 'TR').toLowerCase();
  const params = `term=${encodeURIComponent(term)}&entity=song&limit=${LIMIT}&country=${country}`;
  const response = await fetch(`https://itunes.apple.com/search?${params}`, { signal });
  if (!response.ok) throw new Error(`itunes ${response.status}`);
  const json = (await response.json()) as { results?: ItunesTrack[] };
  return (json.results ?? []).map(toFeedSong).filter((song): song is FeedSong => !!song);
}
