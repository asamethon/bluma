import type { SongPath } from '@/store/slices/preferencesSlice';

type Availability = {
  /** Uygulama içi MusicKit çalma (`appleMusic` bayrağı + iOS + modül). */
  appleMusic: boolean;
  /** "Apple Music'te aç" dış bağlantısı çözülebildi mi (bayraktan bağımsız). */
  appleMusicLink: boolean;
};

/**
 * Dinleme yolu seçeneklerinin sırası: Apple Music önce (Apple Music Identity
 * Guidelines: başka müzik servisleriyle yan yana Apple Music ilk sırada), sonra
 * YouTube ve Spotify. Apple Music bağlantısı iOS ve Android'de bayraktan bağımsız;
 * yalnız bağlantı çözülemezse listede yok.
 */
export function listeningPaths({ appleMusic, appleMusicLink }: Availability): SongPath[] {
  const paths: SongPath[] = [];
  if (appleMusic) paths.push('appleMusic');
  if (appleMusicLink) paths.push('appleMusicLink');
  return [...paths, 'youtube', 'spotify'];
}

/** Kayıtlı yol bu cihazda / bu şarkıda yoksa (bayrak kapandı, bağlantı yok) null: ilk ▶'de yeniden sorulur. */
export function usableSongPath(saved: SongPath | null, availability: Availability): SongPath | null {
  return saved && listeningPaths(availability).includes(saved) ? saved : null;
}
