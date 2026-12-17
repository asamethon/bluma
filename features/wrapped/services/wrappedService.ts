import { store } from '@/store';
import { wrappedConfigLoaded, wrappedFailed, wrappedLoaded, wrappedLoading } from '@/store/slices/wrappedSlice';
import { logger } from '@/utils/logger';
import { doc, getDoc, getFirestore } from '@react-native-firebase/firestore';
import { parseWrappedCommunity, parseWrappedUser } from '../utils/parseWrapped';
import { demoWrapped, type DemoKey, type DemoState } from '../demo/demoDocs';
import { demoClosingNote } from '../demo/demoNote';
import { parseClosingNote } from '../utils/closingNote';
import { parseWrappedConfig } from '../utils/visibility';

export const WRAPPED_YEAR = '2026';

/**
 * Yıl özetini TEK SEFERDE okur (dinleyici yok: veri yılda bir yazılır).
 * Aynı kullanıcı için okunmuşsa ya da okunuyorsa no-op; hata sonraki çağrıda
 * yeniden denenir, kullanıcıya hata metni gösterilmez.
 */
export async function loadWrapped(uid: string): Promise<void> {
  // Geliştirme demosu açıkken gerçek okuma demonun üstüne yazmasın.
  if (__DEV__ && demoActive) return;
  const state = store.getState().wrapped;
  if (state.uid === uid && (state.status === 'loading' || state.status === 'ready')) return;
  store.dispatch(wrappedLoading(uid));
  const db = getFirestore();
  try {
    const [own, community, config] = await Promise.all([
      getDoc(doc(db, 'users', uid, 'wrapped', WRAPPED_YEAR)),
      getDoc(doc(db, 'stats', `community-${WRAPPED_YEAR}`)),
      getDoc(doc(db, 'config', 'wrapped')),
    ]);
    if (__DEV__ && demoActive) return;
    store.dispatch(wrappedLoaded({
      uid,
      doc: own.exists() ? parseWrappedUser(own.data()) : null,
      community: community.exists() ? parseWrappedCommunity(community.data()) : null,
      window: parseWrappedConfig(config.exists() ? config.data() : null),
    }));
  } catch (error) {
    logger.debug('Wrapped okunamadı', error);
    if (__DEV__ && demoActive) return;
    store.dispatch(wrappedFailed(uid));
  }
}

/**
 * Misafir için yalnız config/wrapped (uzaktan aç/kapa). Okunmuşsa no-op;
 * hata olursa varsayılan pencere geçerli kalır.
 */
export async function loadWrappedConfig(): Promise<void> {
  const state = store.getState().wrapped;
  if ((__DEV__ && demoActive) || state.window || state.uid) return;
  try {
    const config = await getDoc(doc(getFirestore(), 'config', 'wrapped'));
    if (__DEV__ && demoActive) return;
    store.dispatch(wrappedConfigLoaded(parseWrappedConfig(config.exists() ? config.data() : null)));
  } catch (error) {
    logger.debug('Wrapped ayarı okunamadı', error);
  }
}

/**
 * YALNIZ GELİŞTİRME: tasarım durumunu Firestore'a dokunmadan store'a koyar;
 * pencere her zaman açık. Üretim paketinde `__DEV__` false olduğundan no-op.
 */
let demoActive = false;

export function loadWrappedDemo(uid: string, key: DemoKey | DemoState, noteVariant?: string) {
  if (!__DEV__) return;
  demoActive = true;
  store.dispatch(wrappedLoading(uid));
  // Durum demoları: yükleniyor ekranında kalır ya da hata ekranına düşer.
  if (key === 'yukleniyor') return;
  if (key === 'hata') {
    store.dispatch(wrappedFailed(uid));
    return;
  }
  const { doc, community } = demoWrapped(key, Date.now());
  store.dispatch(wrappedLoaded({
    uid, doc, community,
    window: { enabled: true, startsAt: 0, endsAt: Number.MAX_SAFE_INTEGER, testers: [], closingNote: parseClosingNote(demoClosingNote(noteVariant)) },
  }));
}
