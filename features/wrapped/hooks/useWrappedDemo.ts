import { useEffect } from 'react';
import { DEMO_KEYS, DEMO_STATES, type DemoKey, type DemoState } from '../demo/demoDocs';
import { loadWrappedDemo } from '../services/wrappedService';

/**
 * YALNIZ GELİŞTİRME: `/wrapped?demo=defne` tasarım durumunu Firestore'a
 * dokunmadan store'a koyar; `not` kapanış notunun yönü/metni (demo/demoNote).
 * Üretimde anahtar hiç tanınmaz. Dönüş: etkin anahtar.
 */
export function useWrappedDemo(demo: string | undefined, uid: string | null, note?: string): DemoKey | DemoState | null {
  const known = [...DEMO_KEYS, ...DEMO_STATES] as readonly string[];
  const key = __DEV__ && demo && known.includes(demo) ? (demo as DemoKey | DemoState) : null;
  useEffect(() => {
    // Misafirde de çalışır: giriş kartının misafir hâli demo penceresiyle görülür.
    if (key) loadWrappedDemo(uid ?? 'demo-misafir', key, note);
  }, [key, note, uid]);
  return key;
}
