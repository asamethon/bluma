import { store } from '@/store';
import { wrappedFailed, wrappedLoaded, wrappedLoading } from '@/store/slices/wrappedSlice';
import { logger } from '@/utils/logger';
import { doc, getDoc, getFirestore } from '@react-native-firebase/firestore';
import { parseWrappedCommunity, parseWrappedUser } from '../utils/parseWrapped';
import { parseWrappedConfig } from '../utils/visibility';

export const WRAPPED_YEAR = '2026';

/**
 * Yıl özetini TEK SEFERDE okur (dinleyici yok: veri yılda bir yazılır).
 * Aynı kullanıcı için okunmuşsa ya da okunuyorsa no-op; hata sonraki çağrıda
 * yeniden denenir, kullanıcıya hata metni gösterilmez.
 */
export async function loadWrapped(uid: string): Promise<void> {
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
    store.dispatch(wrappedLoaded({
      uid,
      doc: own.exists() ? parseWrappedUser(own.data()) : null,
      community: community.exists() ? parseWrappedCommunity(community.data()) : null,
      window: parseWrappedConfig(config.exists() ? config.data() : null),
    }));
  } catch (error) {
    logger.debug('Wrapped okunamadı', error);
    store.dispatch(wrappedFailed(uid));
  }
}
