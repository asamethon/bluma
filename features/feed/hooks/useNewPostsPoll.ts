/**
 * "N yeni gönderi" balonu için yoklama: 45 sn'de bir, yalnız ekran odaktayken
 * ve uygulama ön plandayken. Odak ya da ön plan kaybolunca durur; geri gelince
 * hemen bir kez sorar, sonra aralığa döner.
 */
import { useAppSelector } from '@/store/hooks';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';
import { feedActions } from '../services/feedActions';
import type { FeedTab } from '../types';
import { tabList } from '../utils/listKeys';

export const NEW_COUNT_INTERVAL_MS = 45_000;

export function useNewPostsPoll(tab: FeedTab) {
  const list = tabList(tab);
  // Uç girişli kullanıcı ister; misafirde yoklama yok.
  const hasBaseline = useAppSelector(s => !s.auth.isGuest && !!s.feed.lists[list]?.newestAt);

  useFocusEffect(useCallback(() => {
    if (!hasBaseline) return undefined;
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const start = (immediate: boolean) => {
      stop();
      if (immediate) void feedActions.refreshNewCount(tab);
      timer = setInterval(() => void feedActions.refreshNewCount(tab), NEW_COUNT_INTERVAL_MS);
    };
    if (AppState.currentState === 'active') start(false);
    const sub = AppState.addEventListener('change', next => (next === 'active' ? start(true) : stop()));
    return () => {
      sub.remove();
      stop();
    };
  }, [tab, hasBaseline]));
}
