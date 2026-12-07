/**
 * Şarkı üstverisi (iTunes araması). Akış gönderisi ve bölüm şarkısı aynı şekli
 * taşır; kimlik Apple Music katalog kimliğidir (iTunes `trackId`).
 */
export interface Song {
  provider: 'itunes';
  trackId: number;
  title: string;
  artist: string;
  artworkUrl: string;
  durationMs: number | null;
  appleMusicUrl: string | null;
}
