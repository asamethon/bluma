import { requestShelfJump } from '@/features/home/services/shelfJump';
import { trackWrappedStartReading } from '../services/wrappedEvents';

/**
 * Yeni gelenin kapanışındaki "Okumaya başla": ölç, ana sayfaya "öneri rafına
 * in" isteği bırak, Wrapped'i kapat. Ana sayfa altta açık olduğundan istek
 * modal kapanırken uygulanır.
 */
export function useWrappedStartReading(cards: number, newcomer: boolean, measure: boolean, close: () => void) {
  return () => {
    if (measure) trackWrappedStartReading({ cards, newcomer });
    requestShelfJump();
    close();
  };
}
