import { useEffect } from 'react';
import { trackCelebrationView } from '../services/shareEvents';
import type { CardKind } from '../types';

/** Kutlama ekranı görünümü bir kez sayılır (kart türü değişmedikçe). Analitik dış sistemdir. */
export function useCelebrationView(kind: CardKind | undefined) {
  useEffect(() => {
    if (kind) trackCelebrationView(kind);
  }, [kind]);
}
