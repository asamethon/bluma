import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';
import { premiereActions } from '../services/premiereActions';

/** Açık odada yoklama aralığı (kodlama planı "Canlılık"; sunucu sayıları 15 sn önbellekli). */
export const MESSAGES_INTERVAL_MS = 4_000;

/**
 * Oda mesajlarının yoklaması: yalnız ekran odaktayken ve uygulama ön plandayken,
 * açık odada 4 sn'de bir. Kapalı odada bir kez okunur (salt okunur liste).
 * Ön plana dönünce hemen bir kez sorar, sonra aralığa döner.
 */
export function usePremiereMessages(chapterId: string, mode: 'live' | 'once' | 'off') {
  useFocusEffect(useCallback(() => {
    if (mode === 'off') return undefined;
    void premiereActions.pollMessages(chapterId);
    if (mode === 'once') return undefined;
    const timer = { id: null as ReturnType<typeof setInterval> | null };
    const stop = () => {
      if (timer.id) clearInterval(timer.id);
      timer.id = null;
    };
    const start = (immediate: boolean) => {
      stop();
      if (immediate) void premiereActions.pollMessages(chapterId);
      timer.id = setInterval(() => void premiereActions.pollMessages(chapterId), MESSAGES_INTERVAL_MS);
    };
    if (AppState.currentState === 'active') start(false);
    const sub = AppState.addEventListener('change', next => (next === 'active' ? start(true) : stop()));
    return () => {
      sub.remove();
      stop();
    };
  }, [chapterId, mode]));
}
