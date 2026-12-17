import { DevSettings } from 'react-native';
import type { ApplierDeps } from './otaApplier';

/**
 * Yalnız geliştirme: `EXPO_PUBLIC_OTA_DEMO=1 npx expo start` ile gerçek OTA olmadan
 * örtü geçişi denenir. Kontrol 0,5 sn sonra "var" der, indirme
 * EXPO_PUBLIC_OTA_DEMO_DOWNLOAD_MS (varsayılan 4 sn) sürer, reload = JS yeniden yükleme.
 * Yeniden yüklenen JS aynı sahte paketi görünce döngü koruması devreye girer.
 */
export const isOtaDemo = __DEV__ && process.env.EXPO_PUBLIC_OTA_DEMO === '1';

const DEMO_UPDATE_ID = 'demo-update';
const downloadMs = Number(process.env.EXPO_PUBLIC_OTA_DEMO_DOWNLOAD_MS) || 4_000;
/** Demoda arka plan eşiği 5 sn: 30 dk beklemeden dönüş akışı denenir. */
export const demoResumeAfterMs = 5_000;
const delay = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });

export function demoApplierDeps(real: ApplierDeps): ApplierDeps {
  return {
    ...real,
    enabled: () => true,
    check: async () => {
      await delay(500);
      return { isAvailable: true, isRollBackToEmbedded: false };
    },
    fetch: async () => {
      await delay(downloadMs);
      return { isNew: true, isRollBackToEmbedded: false, manifest: { id: DEMO_UPDATE_ID } };
    },
    reload: async () => { DevSettings.reload('OTA demo'); },
  };
}

export const demoRunningUpdate = () => ({ updateId: DEMO_UPDATE_ID, isEmbeddedLaunch: false });
