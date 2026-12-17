import { useSyncExternalStore } from 'react';
import { getOtaGate, subscribeOtaGate, type OtaGateState } from '../services/otaGate';

/** OTA örtü deposundan dar bir dilim okur; yalnız o dilim değişince render eder. */
export function useOtaGate<T extends OtaGateState[keyof OtaGateState]>(select: (state: OtaGateState) => T): T {
  return useSyncExternalStore(subscribeOtaGate, () => select(getOtaGate()));
}
