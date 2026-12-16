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
    if (denied) {
      // Kural yalnız oluşturmaya izin verir; bağlantı onaydan önce kopup SDK aynı
      // yazımı yeniden gönderince ikinci deneme "update" sayılıp reddedilir. İlki
      // büyük olasılıkla yazıldı; gönderen dokümanı okuyamaz (alıcının isRead'i
      // gizli kalsın diye), bu yüzden doğrulamadan warn (PR 3.12.1).
      logger.warn('Notification write denied (likely a retried write):', reference.id);
      return;
    }
    logger.error('Create notification error:', error);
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

/** Verilen bildirimleri okundu yapar: store'da hemen, Firestore'da tek batch'te. */
export async function markNotificationsRead(ids: readonly string[]) {
  if (!ids.length) return;
  const set = new Set(ids);
  const current = store.getState().notification.notifications;
  store.dispatch(patchNotification({
    notifications: current.map(item => (set.has(item.id) ? { ...item, isRead: true } : item)),
  }));
  try {
    const db = getFirestore();
    const batch = writeBatch(db);
    ids.forEach(id => batch.update(doc(db, 'notifications', id), { isRead: true, updatedAt: serverTimestamp() }));
    await batch.commit();
  } catch (error) {
    logger.error('Mark notifications as read error:', error);
  }
}

/** Kullanıcının okunmamış bildirimleri (markAllAsRead ile aynı sorgu). */
export async function loadUnreadNotifications(userId: string) {
  const db = getFirestore();
  const snapshot = await getDocs(query(collection(db, 'notifications'), where('userId', '==', userId), where('isRead', '==', false)));
  return snapshot.docs.map(item => ({ ...(item.data() as Omit<Notification, 'id'>), id: item.id }));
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
