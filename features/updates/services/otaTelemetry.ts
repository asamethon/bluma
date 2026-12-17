import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import * as Sentry from '@sentry/react-native';
import type { DeferReason, OtaSource } from './otaApplier';

// Fire-and-forget: analitik hatası açılışı asla bekletmez.
const log = (name: string, params: Record<string, string | number>) => {
  logEvent(getAnalytics(), name, params).catch(() => {});
};

/** `ota_applied`: yeni paket bu açılışta çalışıyor; waitMs = kontrol+indirme bekleyişi. */
export function trackOtaApplied(source: OtaSource, waitMs: number) {
  log('ota_applied', { source, waitMs });
  Sentry.addBreadcrumb({ category: 'ota', level: 'info', message: 'OTA uygulandı', data: { source, waitMs } });
}

/** `ota_deferred`: güncelleme şimdi uygulanamadı; uygulama açıldı, sonraki fırsata kaldı. */
export function trackOtaDeferred(reason: DeferReason, error?: unknown) {
  log('ota_deferred', { reason });
  Sentry.addBreadcrumb({
    category: 'ota',
    level: reason === 'error' ? 'warning' : 'info',
    message: `OTA ertelendi: ${reason}`,
    data: error ? { reason, error: error instanceof Error ? error.message : String(error) } : { reason },
  });
}
