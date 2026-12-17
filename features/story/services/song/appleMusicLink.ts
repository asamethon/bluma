import type { ChapterSong } from '@/types';
import { Linking } from 'react-native';

type LinkSong = Pick<ChapterSong, 'title' | 'artist' | 'appleMusicUrl'> & Partial<Pick<ChapterSong, 'trackId' | 'storefront'>>;

const APPLE_HOSTS = ['music.apple.com', 'geo.music.apple.com', 'itunes.apple.com'];

/** Yalnız Apple'ın kendi alan adındaki https bağlantısı kabul edilir. */
function isAppleMusicHref(href: string) {
  const match = /^https:\/\/([^/?#]+)/i.exec(href.trim());
  return !!match && APPLE_HOSTS.includes(match[1].toLowerCase());
}

/**
 * Şarkının Apple Music bağlantısı (MusicKit ve abonelik gerekmez; iOS'ta Müzik
 * uygulamasında, Android'de Apple Music uygulaması ya da tarayıcıda açılır):
 * 1. Yazar şarkıyı seçerken iTunes Search'ün verdiği `trackViewUrl`
 *    (bölüm verisinde `appleMusicUrl`), Apple alan adındaysa.
 * 2. Yoksa iTunes katalog kimliğinden (`trackId`) ve mağazadan kurulan
 *    `music.apple.com/<mağaza>/song/<kimlik>`.
 * İkisi de yoksa null: "Apple Music'te aç" seçeneği gösterilmez.
 */
export function resolveAppleMusicUrl(song: LinkSong): string | null {
  if (song.appleMusicUrl && isAppleMusicHref(song.appleMusicUrl)) return song.appleMusicUrl.trim();
  if (song.trackId && song.trackId > 0) {
    const storefront = (song.storefront ?? '').toLowerCase();
    return `https://music.apple.com/${/^[a-z]{2}$/.test(storefront) ? storefront : 'us'}/song/${song.trackId}`;
  }
  return null;
}

/** YouTube yedeği için: bağlantı çözülemezse Apple Music web araması. */
export function appleMusicUrl(song: LinkSong) {
  const resolved = resolveAppleMusicUrl(song);
  if (resolved) return resolved;
  const query = `${song.artist} ${song.title}`.replace(/\s+/g, ' ').trim();
  return `https://music.apple.com/search?term=${encodeURIComponent(query)}`;
}

export async function openInAppleMusic(song: LinkSong) {
  try {
    await Linking.openURL(appleMusicUrl(song));
    return true;
  } catch {
    return false;
  }
}
