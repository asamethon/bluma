import i18n from '@/i18n';
import { primeCachedUser } from '@/features/auth/services/userCache';
import { store } from '@/store';
import { patchUser } from '@/store/slices/authSlice';
import { loyalCleared } from '@/store/slices/loyalSlice';
import { logger } from '@/utils/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';

/** Alan yoksa açık (varsayılan); yalnız `false` listeden çıkarır. */
export const showsInLoyalReaders = (value: boolean | undefined) => value !== false;

function applyFlag(value: boolean) {
  store.dispatch(patchUser({ showInLoyalReaders: value }));
  const user = store.getState().auth.user;
  if (user) {
    primeCachedUser(user);
    AsyncStorage.setItem('userData', JSON.stringify(user)).catch(() => {});
  }
}

/**
 * "Sadık Okur listelerinde görün": `users/{uid}.showInLoyalReaders` (sync aynası
 * sunucuya taşır; uç okuma anında süzer, gece işi bir sonraki koşuda listeden
 * çıkarır). İyimser: anahtar anında döner, hata olursa geri alınır.
 */
export async function setShowInLoyalReaders(value: boolean): Promise<{ success: boolean; error?: string }> {
  const user = store.getState().auth.user;
  if (!user?.id) return { success: false, error: i18n.t('errors.loginRequired') };
  const previous = showsInLoyalReaders(user.showInLoyalReaders);
  applyFlag(value);
  try {
    await setDoc(doc(getFirestore(), 'users', user.id), { showInLoyalReaders: value, updatedAt: serverTimestamp() }, { merge: true });
    // Listeler ve rozetler bu kişiyi içerebilir: bir sonraki görünüşte yeniden okunur.
    store.dispatch(loyalCleared());
    return { success: true };
  } catch (error) {
    logger.error('Sadık Okur görünürlüğü kaydedilemedi:', error);
    applyFlag(previous);
    return { success: false, error: i18n.t('privacy.updateFailed') };
  }
}
