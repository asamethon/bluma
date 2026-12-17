import type { SongPath } from '@/store/slices/preferencesSlice';

type Availability = {
  /** Uygulama içi MusicKit çalma (`appleMusic` bayrağı + iOS + modül). */
  appleMusic: boolean;
  /** "Apple Music'te aç" dış bağlantısı çözülebildi mi. */
  appleMusicLink: boolean;
};

/**
 * Dinleme yolu seçeneklerinin sırası: Apple Music önce (Apple Music Identity
 * Guidelines: başka müzik servisleriyle yan yana Apple Music ilk sırada), sonra
 * YouTube ve Spotify. Apple Music'in iki biçimi birlikte görünmez:
 * - uygulama içi çalma kullanılabiliyorsa (iOS + bayrak açık) yalnız o;
 *   abonelik/bölge yoksa çalarken YouTube'a düşer,
 * - değilse (iOS'ta bayrak kapalı, Android) "Apple Music'te aç", bağlantı çözülebildiyse.
 */
export function listeningPaths({ appleMusic, appleMusicLink }: Availability): SongPath[] {
  const apple: SongPath[] = appleMusic ? ['appleMusic'] : appleMusicLink ? ['appleMusicLink'] : [];
  return [...apple, 'youtube', 'spotify'];
}

/**
 * Kayıtlı yolun bu cihazda / bu şarkıda geçerli karşılığı. "Apple Music'te aç"
 * seçmiş okur, uygulama içi çalma açıldığında ona geçer (kayıt değişmez: bayrak
 * kapanırsa bağlantıya döner). Yol yoksa null: ilk ▶'de yeniden sorulur.
 */
export function usableSongPath(saved: SongPath | null, availability: Availability): SongPath | null {
  const path = saved === 'appleMusicLink' && availability.appleMusic ? 'appleMusic' : saved;
  return path && listeningPaths(availability).includes(path) ? path : null;
}
