import type { ImperativeRouter } from 'expo-router';
import { router } from '../services/appRouter';

/**
 * expo-router `useRouter()` yerine: aynı-sayfa korumalı uygulama router'ını
 * döner (modül düzeyinde tek nesne, referansı stabil).
 */
export function useRouter(): ImperativeRouter {
  return router;
}
