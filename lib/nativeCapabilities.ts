import { requireOptionalNativeModule } from 'expo';
import { Platform, TurboModuleRegistry, UIManager } from 'react-native';

/**
 * Native modül çalışma anında var mı (docs/V4-FAZ4-PLANI.md karar 9). Faz 4'ün
 * JS'i bugünkü binary'ye OTA ile de gider; tarih seçici ve galeriye kaydetme
 * 28 Aralık binary'siyle (PR 4.0n) gelir. Karar sürüm numarasına göre değil,
 * modülün kendisine bakılarak verilir: modül yoksa "Başka" çipi çizilmez
 * (PR 4.7), "Kaydet" paylaşım sayfasına düşer (PR 4.4).
 */

type Registry = { __nativeComponentRegistry__hasComponent?: (name: string) => boolean };

/** Fabric (köprüsüz) kayıt defteri varsa ona, yoksa eski UIManager'a sorulur. */
function hasNativeComponent(name: string): boolean {
  try {
    const registry = (globalThis as Registry).__nativeComponentRegistry__hasComponent;
    if (typeof registry === 'function') return registry(name);
    return UIManager.hasViewManagerConfig(name);
  } catch {
    return false;
  }
}

function hasTurboModule(name: string): boolean {
  try {
    return TurboModuleRegistry.get(name) != null;
  } catch {
    return false;
  }
}

const cache: { picker?: boolean; media?: boolean } = {};

/**
 * `@react-native-community/datetimepicker`: iOS'ta `RNDateTimePicker` görünümü,
 * Android'de `RNCDatePicker` + `RNCTimePicker` modülleri.
 */
export function hasDateTimePicker(): boolean {
  cache.picker ??= Platform.OS === 'android'
    ? hasTurboModule('RNCDatePicker') && hasTurboModule('RNCTimePicker')
    : hasNativeComponent('RNDateTimePicker');
  return cache.picker;
}

/** `expo-media-library` (Expo modülü `ExpoMediaLibrary`). */
export function hasMediaLibrary(): boolean {
  cache.media ??= requireOptionalNativeModule('ExpoMediaLibrary') != null;
  return cache.media;
}

/** Yalnız Native testler: bilinen bir Fabric bileşeniyle tespitin kendisinin çalıştığını gösterir. */
export const nativeComponentProbe = () => hasNativeComponent('RNSScreen');
