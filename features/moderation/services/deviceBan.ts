import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
} from '@react-native-firebase/firestore';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { logger } from '@/utils/logger';
import { getDeviceId } from './deviceId';

/**
 * Cihaz banı — hesabı silinen tacizcinin yeni hesapla dönmesini engeller.
 *
 * `userDevices/{uid}` hesabı cihaza bağlar; herkese açık DEĞİLDİR (kural:
 * yalnızca admin okur), çünkü cihaz kimliği kişisel veridir. Ban listesi
 * `bannedDevices/{deviceId}` ise doğrudan okunabilir — ama yalnızca id'sini
 * bilerek (list yasak), yani kimse listeyi tarayamaz.
 */

export type DeviceBan = { reason?: string; bannedAt?: unknown };

/**
 * Oturum açan hesabı cihaza bağlar. Ban, hesabı buradan bulur.
 *
 * İki kayıt yazılır: `userDevices/{uid}` (son cihaz) ve
 * `userDevices/{uid}/deviceHistory/{deviceId}` (hesabın kullandığı TÜM
 * cihazlar). Ana kayıt yalnızca sonuncuyu tuttuğu için bir hesabın başka
 * telefonları görünmüyordu (bkz. claude/bluma-moderasyon.md, Vaka 1).
 * Yazmalar bağımsızdır: geçmiş kuralı henüz deploy edilmemişse ana kayıt
 * yine yazılır.
 */
export async function registerDevice(userId: string) {
  const deviceId = await getDeviceId().catch(() => null);
  if (!deviceId) return;
  const db = getFirestore();
  const device = { deviceId, platform: Platform.OS, model: Device.modelName || null };
  await Promise.all([
    setDoc(doc(db, 'userDevices', userId), { userId, ...device, updatedAt: serverTimestamp() }, { merge: true }),
    setDoc(doc(db, 'userDevices', userId, 'deviceHistory', deviceId), { ...device, lastSeen: serverTimestamp() }, { merge: true }),
  ].map(write => write.catch((error: unknown) => {
    // Banlı cihazda kural bu yazmayı reddeder — beklenen durum, sessiz geç.
    logger.debug('Device register skipped:', error);
  })));
}

/** Bu cihaz banlı mı? Banlıysa ban kaydını döner. */
export async function getDeviceBan(): Promise<DeviceBan | null> {
  try {
    const deviceId = await getDeviceId();
    const snap = await getDoc(doc(getFirestore(), 'bannedDevices', deviceId));
    return snap.exists() ? (snap.data() as DeviceBan) : null;
  } catch (error) {
    // Ağ hatasında kullanıcıyı yanlışlıkla kilitleme — banlı değil say.
    logger.error('Device ban check error:', error);
    return null;
  }
}
