import NetInfo from '@react-native-community/netinfo';
import * as Sentry from '@sentry/react-native';
import * as Updates from 'expo-updates';
import { AppState, Platform } from 'react-native';
import { OTA_RESUME_AFTER_MS } from '../constants';
import { demoResumeAfterMs, isOtaDemo } from './otaDemo';
import { applyOnResume, otaApplier } from './otaRuntime';
import { createUpdateChecker } from './updateChecker';

const checker = createUpdateChecker({
  // Açılış/dönüş akışı indirirken (süre aşımından sonra da) ikinci indirme başlamaz.
  enabled: () => !__DEV__ && Platform.OS !== 'web' && Updates.isEnabled && !otaApplier.busy(),
  online: async () => {
    const network = await NetInfo.fetch();
    return AppState.currentState === 'active'
      && network.isConnected !== false && network.isInternetReachable !== false;
  },
  check: Updates.checkForUpdateAsync,
  fetch: Updates.fetchUpdateAsync,
  now: Date.now,
  report: (outcome, error) => {
    // Bağlantı hataları hata izlemeyi doldurmaz; native fallback ayrıca raporlanır.
    Sentry.addBreadcrumb({
      category: 'ota',
      level: outcome === 'error' ? 'warning' : 'info',
      message: `OTA: ${outcome}`,
      data: error ? { reason: error instanceof Error ? error.message : String(error) } : undefined,
    });
  },
});

const lifecycle = { stop: null as (() => void) | null, backgroundAt: null as number | null };

/**
 * Yaşam döngüsü aboneliği tekildir; önceki abonelik varsa kapatılır.
 * 30 dk'dan uzun arka plandan dönüşte örtülü uygulama akışı, daha kısa dönüşte
 * yalnız sessiz arka plan kontrolü çalışır (indirilen paket sonraki açılışa kalır).
 */
export function subscribeToOtaUpdates() {
  lifecycle.stop?.();
  if (!isOtaDemo && (__DEV__ || Platform.OS === 'web' || !Updates.isEnabled)) return () => {};
  const resumeAfterMs = isOtaDemo ? demoResumeAfterMs : OTA_RESUME_AFTER_MS;
  const check = () => { void checker.check(); };
  const appState = AppState.addEventListener('change', state => {
    if (state === 'background') {
      lifecycle.backgroundAt = Date.now();
      return;
    }
    if (state !== 'active') return;
    const away = lifecycle.backgroundAt === null ? 0 : Date.now() - lifecycle.backgroundAt;
    lifecycle.backgroundAt = null;
    if (away >= resumeAfterMs) void applyOnResume().finally(check);
    else check();
  });
  const stopNetwork = NetInfo.addEventListener(network => {
    if (network.isConnected && network.isInternetReachable !== false) check();
  });
  check();
  const stop = () => {
    appState.remove();
    stopNetwork();
    if (lifecycle.stop === stop) lifecycle.stop = null;
  };
  lifecycle.stop = stop;
  return stop;
}
