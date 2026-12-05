import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { trackFeedView } from '../services/feedEvents';
import type { FeedTab } from '../types';

/** Akış ekranı odaklanınca ve sekme değişince `feed_view`. */
export function useFeedViewTracking(tab: FeedTab) {
  useFocusEffect(useCallback(() => trackFeedView(tab), [tab]));
}
