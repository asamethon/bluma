// Firestore'a bildirim yazan Admin SDK istemcisi (API ve sync süreçleri).
// Kimlik: GOOGLE_APPLICATION_CREDENTIALS (servis hesabı JSON'u) — sync
// süreciyle aynı dosya. Emülatörde FIRESTORE_EMULATOR_HOST yeterli.
// İlk kullanımda kurulur: kimlik bilgisi yoksa API yine açılır, yalnız
// bildirim yazımı günlüğe hata düşer.
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { reportNotice } from '../services/reportNotices.js';

let firestore = null;
function db() {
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
    const batch = db().batch();
    for (const id of reporterIds.slice(0, 500)) {
      batch.create(db().collection('notifications').doc(), {
        ...reportNotice(id, outcome, postId),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  },
  /** Okuyucu bildirimleri (services/readerNotices.js): 500'lük batch'ler. */
  async readerNotices(notices) {
    for (let start = 0; start < notices.length; start += 500) {
      const batch = db().batch();
      for (const notice of notices.slice(start, start + 500)) {
        batch.create(db().collection('notifications').doc(), {
          ...notice,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      await batch.commit();
    }
  },
};
