// Moderasyon için hesap silme aracı (VPS'te doğrudan çalıştırılır, admin
// custom claim'i gerektirmez, servis hesabıyla konuşur). Uygulamadaki
// "hesabımı sil" ile AYNI akışı kullanır: hikâyeler, pano, DM'ler,
// başkalarındaki izler (takip, beğeni, yorum), Auth kaydı.
//
//   node delete-account.js --dry-run --uid <uid> [--uid <uid2> ...]
//   node delete-account.js --yes --uid <uid> [--uid <uid2> ...]
//   node delete-account.js --traces-only --uid <uid>   silinmiş hesabın kalan
//     izlerini (gönderdiği bildirimler, beğeni, yorum, takip) temizler
//
// Tacizci için SIRA: önce ban-device.js ile banla, kanıtı al, sonra sil.
// Silmeden önce içerik otomatik yedeklenir (backupUserData.js,
// varsayılan /root/bluma-silinen); yedek alınamazsa o hesap silinmez.
// Silme userDevices kaydını götürür; bannedDevices kaydı (ban) kalır.
// Geri alınamaz. GOOGLE_APPLICATION_CREDENTIALS ayarlı olmalı.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { deleteAllUserData } from './deleteAccount.js';
import { TRACE_CLEANUPS } from './cleanupUserTraces.js';
import { backupUserData } from './backupUserData.js';

const app = initializeApp({ credential: applicationDefault() });
const db = getFirestore(app);
const auth = getAuth(app);

const uids = process.argv.flatMap((a, i, all) => (a === '--uid' && all[i + 1] ? [all[i + 1]] : []));
const dryRun = process.argv.includes('--dry-run');
const confirmed = process.argv.includes('--yes');
const tracesOnly = process.argv.includes('--traces-only');

async function summary(uid) {
  const [user, stories, convs, threads] = await Promise.all([
    db.collection('users').doc(uid).get(),
    db.collection('stories').where('authorId', '==', uid).count().get(),
    db.collection('conversations').where('authorId', '==', uid).count().get(),
    db.collection('messageThreads').where('participants', 'array-contains', uid).count().get(),
  ]);
  const name = user.exists ? user.data().username : '(kullanıcı dokümanı yok)';
  const authUser = await auth.getUser(uid).catch(() => null);
  return `${uid}  ${name}  auth:${authUser ? (authUser.disabled ? 'devre dışı' : 'AKTİF') : 'yok'}`
    + `  hikâye:${stories.data().count} pano:${convs.data().count} dm:${threads.data().count}`;
}

// Hesap silinmiş ama bir iz adımı yarıda kalmışsa (ör. bildirim sınırı):
// yalnızca başkalarının verisindeki izleri yeniden temizler.
async function cleanTraces(uid) {
  for (const cleanup of TRACE_CLEANUPS) {
    try {
      await cleanup(db, uid);
      console.log(`  ${cleanup.name}: tamam`);
    } catch (error) {
      console.error(`  ${cleanup.name}: başarısız (${error.message})`);
    }
  }
}

async function main() {
  if (tracesOnly && uids.length) {
    for (const uid of uids) {
      console.log(`İzler temizleniyor: ${uid}`);
      await cleanTraces(uid);
    }
    return;
  }
  if (!uids.length || (!dryRun && !confirmed)) {
    console.log('Kullanım: --dry-run --uid <uid> [...]  |  --yes --uid <uid> [...]  |  --traces-only --uid <uid> [...]');
    return;
  }
  for (const uid of uids) console.log(await summary(uid));
  if (dryRun) return console.log('\nDry run: hiçbir şey silinmedi.');

  for (const uid of uids) {
    // Yedek alınamazsa silme yapılmaz: geri dönüşü olmayan adım kurtarılabilir olmalı.
    let backup;
    try {
      backup = await backupUserData(db, uid);
      console.log(`Yedek: ${backup.file} (hikâye:${backup.stories} pano:${backup.conversations})`);
    } catch (error) {
      console.error(`Yedek alınamadı, ${uid} SİLİNMEDİ:`, error.message);
      continue;
    }
    try {
      await deleteAllUserData(auth, db, uid);
      console.log(`Silindi: ${uid}`);
    } catch (error) {
      console.error(`Silinemedi ${uid}:`, error.message);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Hata:', error.message);
    process.exit(1);
  });
