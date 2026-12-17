import { useGlobalSearchParams, usePathname } from 'expo-router';
import { router } from '@/features/navigation/services/appRouter';
import { useEffect } from 'react';
import { updateOtaGate } from '../services/otaGate';
import { rememberRoute } from '../services/otaRoute';
import { useOtaGate } from './useOtaGate';

/**
 * Reload'dan önce nereye döneceğimizi bilmek için ekrandaki rotayı OTA
 * servisine yazar; reload'dan sonra açılış bitince (appReady) o rotaya bir kez gider.
 */
export function useOtaRouteMemory(appReady: boolean) {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const restoreRoute = useOtaGate(state => state.restoreRoute);

  useEffect(() => {
    rememberRoute(pathname, params);
  }, [pathname, params]);

  useEffect(() => {
    if (!appReady || !restoreRoute) return;
    updateOtaGate({ restoreRoute: null });
    router.push(restoreRoute as Parameters<typeof router.push>[0]);
  }, [appReady, restoreRoute]);
}
