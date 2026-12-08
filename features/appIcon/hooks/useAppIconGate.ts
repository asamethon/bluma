import { useEffect } from 'react';
import { subscribeToAppIcon } from '../services/appIconService';

/** Açılış tamamlanınca ikon durumu ve sezon okunur; splash hiçbir ağ isteğini beklemez. */
export function useAppIconGate(appReady: boolean) {
  useEffect(() => {
    if (appReady) return subscribeToAppIcon();
  }, [appReady]);
}
