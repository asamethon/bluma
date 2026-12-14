import type { WrappedCardId } from '../types';

/** Kart süresi (Instagram kası): 6 sn. */
export const CARD_DURATION = 6000;

/**
 * Kartın otomatik ilerleme süresi (ms). Kapanış notu kendiliğinden ilerlemez
 * (null): kullanıcının düğmeye dokunma şansı olmalı; dokununca kapanışa geçer.
 */
export const cardDuration = (id: WrappedCardId): number | null => (id === 'note' ? null : CARD_DURATION);
