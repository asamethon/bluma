// Firestore'a bildirim yazan Admin SDK istemcisi (API ve sync süreçleri).
// Kimlik: GOOGLE_APPLICATION_CREDENTIALS (servis hesabı JSON'u) — sync
// süreciyle aynı dosya. Emülatörde FIRESTORE_EMULATOR_HOST yeterli.
// İlk kullanımda kurulur: kimlik bilgisi yoksa API yine açılır, yalnız
// bildirim yazımı günlüğe hata düşer.
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { reportNotice } from '../services/reportNotices.js';
import { createOnce } from './createOnce.js';

let firestore = null;
/** Admin SDK Firestore'u (planlı yayın da bunu kullanır: services/scheduledPublish.js). */
export function adminFirestore() {
  if (!firestore) {
    const app = initializeApp(process.env.FIRESTORE_EMULATOR_HOST
      ? { projectId: process.env.GCLOUD_PROJECT || 'demo-bluma' }
      : { credential: applicationDefault() }, 'feed-api');
    firestore = getFirestore(app);
  }
  return firestore;
}

export const firestoreNotifier = {
  /** Her şikâyet edene bir bildirim; tek batch (en çok 500 kişi). */
  async reportResolved(reporterIds, outcome, postId) {
    if (!reporterIds.length) return;
    const batch = adminFirestore().batch();
    for (const id of reporterIds.slice(0, 500)) {
      batch.create(adminFirestore().collection('notifications').doc(), {
        ...reportNotice(id, outcome, postId),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  },
  /**
   * Okuyucu ve yazar bildirimleri (services/readerNotices.js): deterministik kimlikle, kişi
   * başına bir kez. Var olan doküman atlanır (aynı yayın olayı ikinci kez geldi).
   */
  async readerNotices(notices) {
    const result = await createOnce(adminFirestore().collection('notifications'), notices, doc => ({
      ...doc,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }));
    if (result.skipped) console.log(`[reader] ${result.skipped} bildirim zaten vardı, atlandı`);
    return result;
  },
  /**
   * Yazara Sor (lib/questionNotices.js): tekil bildirimler bir kez; günlük "N yeni soru"
   * özeti (`upsert`) her yeni soruda üstüne yazılır ve okunmamışa döner.
   */
  async questionNotices(notices) {
    const collection = adminFirestore().collection('notifications');
    const stamp = doc => ({ ...doc, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    await Promise.all(notices.filter(item => item.upsert).map(item => collection.doc(item.id).set(stamp(item.doc))));
    return createOnce(collection, notices.filter(item => !item.upsert), stamp);
  },
  /** Gönderi etkileşim bildirimleri (lib/postNotices.js): deterministik kimlikle, bir kez. */
  async postNotices(notices) {
    return createOnce(adminFirestore().collection('notifications'), notices, doc => ({
      ...doc,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }));
  },
  /**
   * Alıcı başına { language, settings }: push dili `userPushTokens/{uid}.language` (istemci
   * kaydeder), tercihler `notificationSettings/{uid}`. Tek getAll; belge yoksa alan null.
   */
  async recipientProfiles(uids) {
    const db = adminFirestore();
    const refs = uids.flatMap(uid => [db.collection('notificationSettings').doc(uid), db.collection('userPushTokens').doc(uid)]);
    const snapshots = await db.getAll(...refs);
    return new Map(uids.map((uid, index) => [uid, {
      settings: snapshots[index * 2].exists ? snapshots[index * 2].data() : null,
      language: snapshots[index * 2 + 1].exists ? snapshots[index * 2 + 1].data()?.language ?? null : null,
    }]));
  },
};
