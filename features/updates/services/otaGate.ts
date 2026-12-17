/**
 * OTA örtüsünün durumu (React dışı küçük bir dış depo; useSyncExternalStore ile okunur).
 * - coldSettled: soğuk açılış kararı verildi, uygulama ağacı kurulabilir.
 * - cover: örtü görünür mü (soğuk açılışta native splash'in altında, dönüşte ağacın üstünde).
 * - slow: indirme uzadı, "Yeni sürüm yükleniyor" yazısı görünür.
 * - restoreRoute: reload'dan önce kaydedilmiş rota; açılış bitince bir kez gidilir.
 */
export interface OtaGateState {
  coldSettled: boolean;
  cover: boolean;
  slow: boolean;
  restoreRoute: string | null;
}

const store = {
  state: { coldSettled: false, cover: true, slow: false, restoreRoute: null } as OtaGateState,
  listeners: new Set<() => void>(),
};

export function updateOtaGate(patch: Partial<OtaGateState>) {
  const next = { ...store.state, ...patch };
  if ((Object.keys(patch) as (keyof OtaGateState)[]).every(key => next[key] === store.state[key])) return;
  store.state = next;
  store.listeners.forEach(listener => listener());
}

export function subscribeOtaGate(listener: () => void) {
  store.listeners.add(listener);
  return () => { store.listeners.delete(listener); };
}

export const getOtaGate = () => store.state;
