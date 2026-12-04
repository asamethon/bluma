import { useEffect } from 'react';
import { AppState } from 'react-native';
import { loadCachedFlags, refreshRemoteFlags } from '../services/remoteFlags';

const REFRESH_INTERVAL_MS = 15 * 60 * 1000;

/**
 * Kökte bir kez kurulur: önbellekteki bayraklar hemen, sunucudakiler açılış
 * tamamlanınca ve uygulama ön plana döndükçe (en sık 15 dakikada bir) okunur.
 */
export function useRemoteFlags(appReady: boolean) {
  useEffect(() => {
    void loadCachedFlags();
  }, []);

  useEffect(() => {
    if (!appReady) return;
    const state = { lastRefresh: Date.now() };
    void refreshRemoteFlags();
    const subscription = AppState.addEventListener('change', next => {
      if (next !== 'active' || Date.now() - state.lastRefresh < REFRESH_INTERVAL_MS) return;
      state.lastRefresh = Date.now();
      void refreshRemoteFlags();
    });
    return () => subscription.remove();
  }, [appReady]);
}
