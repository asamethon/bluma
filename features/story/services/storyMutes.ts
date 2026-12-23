import { loadUnreadNotifications, markNotificationsRead } from '@/features/notifications/services/notificationRepository';
import { mutedPeriodUnread } from '@/features/notifications/utils/mutedNotifications';
import { store } from '@/store';
import { setStoryMuted } from '@/store/slices/authorScheduleSlice';
import { logger } from '@/utils/logger';
import { toMillis } from '@/utils/time';
import { deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';

/**
 * Hikâye bildirimlerini kapatma (`users/{uid}/storyMutes/{storyId}`, yalnız
 * sahibi; docs/V4-FAZ4-PLANI.md §2, karar §12-11). Doküman varsa kapalı.
 * Push süzgeci push-worker'da (PR 4.14), uygulama içi liste istemcide süzülür.
 */

const muteRef = (userId: string, storyId: string) => doc(getFirestore(), 'users', userId, 'storyMutes', storyId);

/** Durumu bir kez okur ve store'a yazar; misafirde false. */
export async function loadStoryMute(storyId: string): Promise<boolean> {
  const userId = store.getState().auth.user?.id;
  if (!userId) return false;
  try {
    const muted = (await getDoc(muteRef(userId, storyId))).exists();
    store.dispatch(setStoryMuted({ storyId, muted }));
    return muted;
  } catch (error) {
    logger.debug('Story mute unavailable:', error);
    return false;
  }
}

/** Aç/kapa (iyimser; hatada geri alır). */
export async function setStoryMute(storyId: string, muted: boolean): Promise<boolean> {
  const userId = store.getState().auth.user?.id;
  if (!userId) return false;
  const before = store.getState().authorSchedule.muted[storyId] ?? false;
  store.dispatch(setStoryMuted({ storyId, muted }));
  try {
    await writeStoryMute(userId, storyId, muted);
    return true;
  } catch (error) {
    logger.warn('Story mute write failed:', error);
    store.dispatch(setStoryMuted({ storyId, muted: before }));
    return false;
  }
}

/**
 * Yalnız yazma (store'a dokunmaz, hata fırlatır): menü anahtarı ve bölüm sonu
 * aboneliği (`setStoryNotify`) aynı yazımı kullanır.
 */
export async function writeStoryMute(userId: string, storyId: string, muted: boolean): Promise<void> {
  const ref = muteRef(userId, storyId);
  if (muted) {
    await setDoc(ref, { createdAt: serverTimestamp() });
    return;
  }
  // Önce susturma süresinde gelenleri okundu yap, sonra kaydı sil: liste geri açılınca rozet sıçramaz.
  await markMutedPeriodRead(userId, storyId, toMillis((await getDoc(ref)).data()?.createdAt));
  await deleteDoc(ref);
}

/** Susturma kalkarken: o hikâyenin susturma süresince gelen bildirimleri okundu (listede kalırlar). */
async function markMutedPeriodRead(userId: string, storyId: string, mutedAt: number) {
  try {
    const listed = store.getState().notification.notifications;
    const ids = new Set([
      ...mutedPeriodUnread(listed, storyId, mutedAt),
      ...mutedPeriodUnread(await loadUnreadNotifications(userId), storyId, mutedAt),
    ]);
    await markNotificationsRead([...ids]);
  } catch (error) {
    logger.warn('Muted-period notifications not marked read:', error);
  }
}
