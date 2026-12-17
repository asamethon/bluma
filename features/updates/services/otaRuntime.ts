import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { AppState, Platform } from 'react-native';
import { readCachedFlags } from '@/features/flags/services/remoteFlags';
import { store } from '@/store';
import { splashReloadScreen } from '../splashLook';
import { createOtaApplier, type ApplierDeps, type ReloadMarker } from './otaApplier';
import { demoApplierDeps, demoRunningUpdate, isOtaDemo } from './otaDemo';
import { updateOtaGate } from './otaGate';
import { readLaunchRecord } from './otaLaunchRecord';
import { buildRestoreHref, currentRoute, isTextEntryRoute } from './otaRoute';
import { trackOtaApplied, trackOtaDeferred } from './otaTelemetry';

const MARKER_KEY = 'bluma.ota.reloadMarker';

const loadMarker = async (): Promise<ReloadMarker | null> => {
  const raw = await AsyncStorage.getItem(MARKER_KEY).catch(() => null);
  try { return raw ? JSON.parse(raw) as ReloadMarker : null; } catch { return null; }
};
const saveMarker = (marker: ReloadMarker) => AsyncStorage.setItem(MARKER_KEY, JSON.stringify(marker));

/** __DEV__, Expo Go, web, expo-updates kapalı ya da acil durum açılışı: hiçbir şey yapılmaz. */
const enabled = () => !__DEV__ && Platform.OS !== 'web' && Updates.isEnabled
  && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && !Updates.isEmergencyLaunch;

const realDeps: ApplierDeps = {
  enabled,
  reloadAllowed: async () => (await readCachedFlags()).otaReload,
  online: async () => {
    const network = await NetInfo.fetch();
    return network.isConnected !== false && network.isInternetReachable !== false;
  },
  check: Updates.checkForUpdateAsync,
  fetch: Updates.fetchUpdateAsync,
  reload: () => Updates.reloadAsync({ reloadScreenOptions: splashReloadScreen() }),
  loadMarker,
  saveMarker,
  onSlow: () => {
    // Soğuk açılışta yazı native splash'in altındaki aynı görünümlü örtüdedir;
    // native splash kalkınca yazı görünür, görsel yerinden oynamaz.
    updateOtaGate({ slow: true });
    void SplashScreen.hideAsync().catch(() => {});
  },
  onDeferred: trackOtaDeferred,
  wait: ms => new Promise(resolve => { setTimeout(resolve, ms); }),
  now: Date.now,
};

const deps = isOtaDemo ? demoApplierDeps(realDeps) : realDeps;
export const otaApplier = createOtaApplier(deps);

const running = () => (isOtaDemo
  ? demoRunningUpdate()
  : { updateId: Updates.updateId, isEmbeddedLaunch: Updates.isEmbeddedLaunch });

const launch = { started: false };

/** Modül yüklenir yüklenmez (_layout) çağrılır; native splash bu karar verilene kadar açık kalır. */
export function startOtaLaunch() {
  if (launch.started) return;
  launch.started = true;
  if (!deps.enabled()) {
    updateOtaGate({ coldSettled: true, cover: false });
    return;
  }
  void (async () => {
    const record = readLaunchRecord(await loadMarker(), running(), Date.now());
    if (record.nextMarker) await saveMarker(record.nextMarker).catch(() => {});
    if (record.applied) trackOtaApplied(record.applied.source, record.applied.waitMs);
    // Reload'dan yeni çıktıysak tekrar kontrol yok: bir açılışta en fazla bir reload.
    // Arka planda başlatılan açılışta (ör. sessiz bildirim) da beklenmez.
    if (!record.reloaded && AppState.currentState !== 'background') await otaApplier.apply('cold_start');
    updateOtaGate({ coldSettled: true, cover: false, slow: false, restoreRoute: record.restoreRoute });
  })().catch(() => updateOtaGate({ coldSettled: true, cover: false, slow: false }));
}

/** Uzun arka plandan dönüş: örtü uygulamanın üstüne çıkar, aynı akış çalışır. */
export async function applyOnResume() {
  const { pathname, params } = currentRoute();
  if (!deps.enabled() || isTextEntryRoute(pathname) || otaApplier.busy()) return;
  const signedIn = !!store.getState().auth.user?.id && !store.getState().auth.isGuest;
  updateOtaGate({ cover: true, slow: false });
  try {
    await otaApplier.apply('resume', buildRestoreHref(pathname, params, signedIn));
  } finally {
    updateOtaGate({ cover: false, slow: false });
  }
}
