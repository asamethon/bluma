import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import { detectLaunchChange } from './otaLaunchChange';
import { trackOtaApplied } from './otaTelemetry';

const LAST_LAUNCH_KEY = 'bluma.ota.lastLaunchedUpdate';
/** #84'ün JS reload izi; artık okunmuyor, cihazda kalmasın. */
const LEGACY_RELOAD_MARKER_KEY = 'bluma.ota.reloadMarker';

const launch = { recorded: false };

/**
 * Soğuk açılışta bir kez (_layout modül yüklenirken): çalışan paket önceki
 * açılıştakinden farklıysa `ota_applied { source: native_launch }` yazılır.
 * Ağ beklemez, açılışı bekletmez; hata sessizce yutulur.
 */
export function recordOtaLaunch() {
  if (launch.recorded || __DEV__ || Platform.OS === 'web' || !Updates.isEnabled) return;
  launch.recorded = true;
  void (async () => {
    const previous = await AsyncStorage.getItem(LAST_LAUNCH_KEY);
    const change = detectLaunchChange(previous, {
      updateId: Updates.updateId,
      isEmbeddedLaunch: Updates.isEmbeddedLaunch,
      isEmergencyLaunch: Updates.isEmergencyLaunch,
    });
    if (change.store) await AsyncStorage.setItem(LAST_LAUNCH_KEY, change.store);
    if (change.applied) trackOtaApplied(change.applied.kind, change.applied.updateId);
    await AsyncStorage.removeItem(LEGACY_RELOAD_MARKER_KEY);
  })().catch(() => {});
}
