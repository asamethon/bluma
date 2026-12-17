import { logger } from '@/utils/logger';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import type { CardAction } from '../hooks/useShareCard';
import type { CardKind } from '../types';

// `share_card`, `celebration_view` (docs/V4-FAZ4-PLANI.md §9): fire-and-forget, kart içeriği gönderilmez.
const KIND: Record<CardKind, string> = {
  launch: 'launch', milestone: 'milestone', loyal: 'loyal', firstReaders: 'first_reader', qa: 'qa',
};
const TARGET: Record<CardAction, string> = {
  instagramStory: 'story', instagramPost: 'post', message: 'message', save: 'save',
};

export function trackShareCard(kind: CardKind, action: CardAction) {
  const params = { kind: KIND[kind], target: TARGET[action] };
  logger.debug('[analytics] share_card', params);
  logEvent(getAnalytics(), 'share_card', params).catch(() => {});
}

/** `celebration_view` (§9): kutlama ekranı açıldı; `kind` kart türü. */
export function trackCelebrationView(kind: CardKind) {
  const params = { kind: KIND[kind] };
  logger.debug('[analytics] celebration_view', params);
  logEvent(getAnalytics(), 'celebration_view', params).catch(() => {});
}
