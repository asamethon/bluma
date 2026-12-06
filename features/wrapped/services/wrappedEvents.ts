import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import type { WrappedCardId } from '../types';
import type { WrappedShareTarget } from './shareWrapped';

/**
 * Wrapped ölçüm olayları. Hepsi fire-and-forget; ölçüm akışı bloklamaz.
 * `cards` kişinin kart sayısı, `newcomer` 0-1 hikâyeye uğrayan ("hoş geldin" yılı).
 */
type Audience = { cards: number; newcomer: boolean };

const track = (name: string, params: Record<string, string | number>) => {
  logEvent(getAnalytics(), name, params).catch(() => {});
};
const audience = ({ cards, newcomer }: Audience) => ({ cards, newcomer: newcomer ? 'yes' : 'no' });

/** Görüntüleyici açılışı başına bir "son karta ulaştı" sayılır (tekrar izle saymaz). */
let completed = false;

export function trackWrappedOpen(info: Audience) {
  completed = false;
  track('wrapped_open', audience(info));
}

export function trackWrappedComplete(info: Audience) {
  if (completed) return;
  completed = true;
  track('wrapped_complete', audience(info));
}

/** `card`: paylaşılan kartın türü; "Tümünü paylaş" için `all`. */
export function trackWrappedShare(card: WrappedCardId | 'all', target: WrappedShareTarget | 'all') {
  track('wrapped_share', { card, target });
}

export function trackWrappedStartReading(info: Audience) {
  track('wrapped_start_reading', audience(info));
}
