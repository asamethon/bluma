import type { FeedSong } from '../types';

/** iTunes Search API'nin bize gereken alanları. */
export type ItunesTrack = {
  kind?: string;
  trackId?: number;
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  trackTimeMillis?: number;
  trackViewUrl?: string;
};

/** Sonuç satırını FeedSong'a çevirir; eksik ya da şarkı olmayan satır null döner. */
export function toFeedSong(track: ItunesTrack): FeedSong | null {
  if (track.kind !== 'song' || !track.trackId || !track.trackName || !track.artistName) return null;
  return {
    provider: 'itunes',
    trackId: track.trackId,
    title: track.trackName,
    artist: track.artistName,
    // 100x100 kapak kartta bulanık durur; aynı adresin 300'lük sürümü var.
    artworkUrl: (track.artworkUrl100 ?? '').replace('100x100bb', '300x300bb'),
    durationMs: track.trackTimeMillis ?? null,
    appleMusicUrl: track.trackViewUrl ?? null,
  };
}

/** 222000 → "3:42". */
export function formatDuration(ms: number | null): string | null {
  if (!ms || ms <= 0) return null;
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
