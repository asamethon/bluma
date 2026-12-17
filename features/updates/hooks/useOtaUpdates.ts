import { useEffect } from 'react';
import { subscribeToOtaUpdates } from '../services/otaUpdates';

/** Açılış tamamlanınca dış sistem aboneliği (arka plan indirmesi). Açılıştaki kontrolü native taraf yapar. */
export function useOtaUpdates(appReady: boolean) {
  useEffect(() => {
    if (appReady) return subscribeToOtaUpdates();
  }, [appReady]);
}
