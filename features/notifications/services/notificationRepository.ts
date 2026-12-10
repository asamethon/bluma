import { store } from '@/store';
import { patchNotification } from '@/store/slices/notificationSlice';
import type { Notification, NotificationSettings } from '@/types';
import { logger } from '@/utils/logger';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

export type NotificationInput = Omit<Notification, 'id' | 'createdAt' | 'updatedAt'>;

const compact = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(compact);
  if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, item]) => item !== undefined && item !== null && item !== '')
      .map(([key, item]) => [key, compact(item)]),
  );
};

/**
 * `id` verilirse deterministik: aynı olay ikinci kez bildirim üretmez. Kural yalnız
 * oluşturmaya izin verir (güncelleme alıcıya ait); doküman varsa yazım reddedilir
 * ve bu beklenen sonuçtur (ör. beğen → geri al → tekrar beğen).
 */
export async function createNotification(notification: NotificationInput, id?: string) {
  const notifications = collection(getFirestore(), 'notifications');
  const reference = id ? doc(notifications, id) : doc(notifications);
  try {
    await setDoc(reference, compact({ ...notification, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  } catch (error) {
    const denied = (error as { code?: string })?.code === 'firestore/permission-denied';
    if (id && denied) {
      logger.debug('Notification already sent:', id);
      return;
    }
    if (denied && (await alreadyWritten(reference))) {
      // Bağlantı onaydan önce koptu, SDK aynı yazımı yeniden gönderdi: ilki yazılmıştı.
      logger.warn('Notification write retried after it landed:', reference.id);
      return;
    }
    logger.error('Create notification error:', error);
  }
}

/** Reddedilen yazımın dokümanı zaten var mı (gönderen kendi bildirimini okuyabilir). */
async function alreadyWritten(reference: ReturnType<typeof doc>) {
  try {
    return (await getDoc(reference)).exists();
  } catch {
    return false;
  }
}

export async function markAsRead(notificationId: string) {
  try {
    await updateDoc(doc(getFirestore(), 'notifications', notificationId), { isRead: true, updatedAt: serverTimestamp() });
  } catch (error) {
    logger.error('Mark as read error:', error);
  }
}

export async function markAllAsRead(userId: string) {
  try {
    const db = getFirestore();
    const snapshot = await getDocs(query(collection(db, 'notifications'), where('userId', '==', userId), where('isRead', '==', false)));
    const batch = writeBatch(db);
    snapshot.docs.forEach(item => batch.update(item.ref, { isRead: true, updatedAt: serverTimestamp() }));
    await batch.commit();
  } catch (error) {
    logger.error('Mark all as read error:', error);
  }
}

export async function deleteNotification(notificationId: string) {
  try {
    await deleteDoc(doc(getFirestore(), 'notifications', notificationId));
  } catch (error) {
    logger.error('Delete notification error:', error);
  }
}

export async function loadNotificationSettings(userId: string) {
  try {
    const reference = doc(getFirestore(), 'notificationSettings', userId);
    const snapshot = await getDoc(reference);
    if (snapshot.exists()) {
      store.dispatch(patchNotification({ settings: snapshot.data() as NotificationSettings }));
      return;
    }
    const settings: NotificationSettings = {
      userId,
      followNotifications: true,
      likeNotifications: true,
      commentNotifications: true,
      mentionNotifications: true,
      storyNotifications: true,
      pushNotifications: true,
      updatedAt: serverTimestamp(),
    } as NotificationSettings;
    await setDoc(reference, settings);
    store.dispatch(patchNotification({ settings }));
  } catch (error) {
    logger.error('Load notification settings error:', error);
  }
}

export async function updateNotificationSettings(userId: string, updates: Partial<NotificationSettings>) {
  const previous = store.getState().notification.settings;
  if (previous) store.dispatch(patchNotification({ settings: { ...previous, ...updates } }));
  try {
    await updateDoc(doc(getFirestore(), 'notificationSettings', userId), { ...updates, updatedAt: serverTimestamp() });
  } catch (error) {
    logger.error('Update notification settings error:', error);
    if (previous) store.dispatch(patchNotification({ settings: previous }));
  }
}
