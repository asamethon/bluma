import { useAppSelector } from '@/store/hooks';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { discoverActions } from '../services/discoverActions';

/** Gündem: son 24 saatin etiketleri. Odakta yüklenir (5 dk önbellek). */
export function useTrending(enabled: boolean) {
  const items = useAppSelector(s => s.discover.trending.items);
  const status = useAppSelector(s => s.discover.trending.status);
  useFocusEffect(useCallback(() => {
    if (enabled) void discoverActions.loadTrending();
  }, [enabled]));
  return { items, status, retry: () => discoverActions.loadTrending(true) };
}
