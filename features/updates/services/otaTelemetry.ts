import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import * as Sentry from '@sentry/react-native';

/**
 * `ota_applied`: yeni paket bu açılışta çalışıyor. Güncellemeyi soğuk açılışta
 * native taraf yükler (fallbackToCacheTimeout), bu yüzden kaynak hep `native_launch`.
 * kind: update (yeni OTA) | rollback (gömülü pakete dönüş). Fire-and-forget.
 */
export function trackOtaApplied(kind: 'update' | 'rollback', updateId: string) {
  logEvent(getAnalytics(), 'ota_applied', { source: 'native_launch', kind, updateId }).catch(() => {});
  Sentry.addBreadcrumb({ category: 'ota', level: 'info', message: 'OTA uygulandı', data: { kind, updateId } });
}
