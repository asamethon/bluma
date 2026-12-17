import { useEffect } from 'react';
import { trackWrappedComplete, trackWrappedOpen } from '../services/wrappedEvents';

/**
 * Görüntüleyicinin ölçümü: açılış (mount) ve son karta ulaşma. Kart değişimi
 * kendiliğinden ilerlemeden de gelebildiği için olay işleyicisinde değil,
 * dizine bağlı burada atılır. Demo (`measure` false) ölçülmez.
 */
export function useWrappedEvents(index: number, cards: number, newcomer: boolean, measure: boolean) {
  useEffect(() => {
    // Kart sayısı ve grup açıkken değişmez: pratikte yalnız açılışta çalışır.
    if (measure) trackWrappedOpen({ cards, newcomer });
  }, [cards, measure, newcomer]);

  useEffect(() => {
    if (measure && cards > 0 && index === cards - 1) trackWrappedComplete({ cards, newcomer });
  }, [cards, index, measure, newcomer]);
}
