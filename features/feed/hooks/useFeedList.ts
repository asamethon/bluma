/**
 * Bir akış listesini ekrana bağlar: odaklanınca ilk sayfa (liste boşsa),
 * çekip yenileme, sona yaklaşınca sonraki sayfa. Durum store'da, ekran yalnız
 * anahtarları ve durumu okur; satırlar gönderiyi kendi selector'ıyla çeker.
 *
 * `fetchPage` stabil olmalı (modül düzeyi ya da useCallback). `enabled: false`
 * ise (misafirde Takip gibi) istek atılmaz.
 */
import { useAppSelector } from '@/store/hooks';
import { emptyList } from '@/store/slices/feedSlice';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { feedActions } from '../services/feedActions';
import type { Page } from '../types';

export function useFeedList(list: string, fetchPage: (cursor: string | null) => Promise<Page>, enabled = true) {
  const state = useAppSelector(s => s.feed.lists[list] ?? emptyList);
  const untouched = state.keys.length === 0 && state.status === 'idle' && !state.exhausted;

  useFocusEffect(useCallback(() => {
    if (enabled && untouched) void feedActions.loadList(list, fetchPage, 'initial');
  }, [list, fetchPage, untouched, enabled]));

  const refresh = useCallback(() => feedActions.loadList(list, fetchPage, 'refresh'), [list, fetchPage]);
  const loadMore = useCallback(() => feedActions.loadList(list, fetchPage, 'more'), [list, fetchPage]);
  const retry = useCallback(
    () => feedActions.loadList(list, fetchPage, state.keys.length ? 'more' : 'initial'),
    [list, fetchPage, state.keys.length],
  );

  return {
    keys: state.keys,
    status: state.status,
    error: state.error,
    exhausted: state.exhausted,
    refresh,
    loadMore,
    retry,
  };
}
