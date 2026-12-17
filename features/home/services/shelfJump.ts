import type { FeedSource } from '@/features/discovery/constants';

/**
 * Başka bir ekrandan "ana sayfada şu rafa in" isteği (Wrapped kapanışındaki
 * "Okumaya başla"). İstek bekler; ana sayfa listesi hazır olunca bir kez
 * uygulanıp silinir. Rota parametresi kullanılmıyor: sekme rotasına parametre
 * taşımak native sekmelerde güvenilir değil.
 */
let pending: FeedSource[] | null = null;
const listeners = new Set<() => void>();

/** Sırayla ilk bulunan raf seçilir (kişisel öneri yoksa genel öneri). */
export const RECOMMENDATION_SHELVES: FeedSource[] = ['for_you', 'popular_now', 'editors_pick', 'new_arrivals', 'most_read'];

export function requestShelfJump(shelves: FeedSource[] = RECOMMENDATION_SHELVES) {
  pending = shelves;
  listeners.forEach(listener => listener());
}

export function takeShelfJump(): FeedSource[] | null {
  const shelves = pending;
  pending = null;
  listeners.forEach(listener => listener());
  return shelves;
}

export const peekShelfJump = () => pending;

export function subscribeShelfJump(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
