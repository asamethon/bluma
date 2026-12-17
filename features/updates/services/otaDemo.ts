import { DevSettings } from 'react-native';
import type { ApplierDeps } from './otaApplier';

/**
 * Yalnız geliştirme: `EXPO_PUBLIC_OTA_DEMO=1 npx expo start` ile gerçek OTA olmadan
 * örtü geçişi denenir. Kontrol 0,5 sn sonra "var" der, indirme
 * EXPO_PUBLIC_OTA_DEMO_DOWNLOAD_MS (varsayılan 4 sn) sürer, reload = JS yeniden yükleme.
 * Her indirme yeni bir sahte paket kimliği üretir (her seferinde "yeni sürüm");
 * reload'dan yeni çıkan JS izi görüp tekrar denemez (tek reload).
 */
export const isOtaDemo = __DEV__ && process.env.EXPO_PUBLIC_OTA_DEMO === '1';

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
      return { isNew: true, isRollBackToEmbedded: false, manifest: { id: `demo-${Date.now()}` } };
    },
    reload: async () => { DevSettings.reload('OTA demo'); },
  };
}

/** Demoda çalışan paket bilinmez: olay yazılmaz, döngü koruması yine izle çalışır. */
export const demoRunningUpdate = () => ({ updateId: null, isEmbeddedLaunch: false });
