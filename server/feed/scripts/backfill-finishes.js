// TEK SEFERLİK (tekrar çalıştırılabilir): Sadık Okur geçmişi için okuma ilerlemesinden
// tahmini bölüm bitişleri (v4 Faz 4, PR 4.11; karar §12-5). Tahmin kuralı ve güvenceler:
// services/finishBackfill.js. Var olan satıra dokunmaz; yazan koşu sonraki gecelik Sadık Okur
// turunu bildirimsiz yapar.
//
//   node scripts/backfill-finishes.js --dry-run   kaç ilerleme kaydı, kaç yeni satır, kaç hikâye/okur
//   node scripts/backfill-finishes.js --yes       yazar
//
// Gerekenler: Postgres (DATABASE_URL ya da PG*), Firestore Admin kimliği
// (GOOGLE_APPLICATION_CREDENTIALS; emülatörde FIRESTORE_EMULATOR_HOST). Hikâye ve kullanıcılar
// aynadan okunur: sync sağlıklı olmalı (/health). Komutlar: PR açıklaması.
import { createPool } from '../db.js';
import { adminFirestore } from '../lib/firestoreNotifier.js';
import { applyBackfill, countNew, planBackfill } from '../services/finishBackfill.js';

const argv = process.argv.slice(2);
const confirmed = argv.includes('--yes');
const dryRun = argv.includes('--dry-run');

async function readProgress() {
  const snapshot = await adminFirestore().collectionGroup('readingProgress')
    .select('chapterIndex', 'chapterId', 'scrollRatio', 'updatedAt').get();
  return snapshot.docs
    .filter(doc => doc.ref.parent.parent?.parent?.id === 'users')
    .map(doc => ({ userId: doc.ref.parent.parent.id, storyId: doc.id, data: doc.data() }));
}

async function main(pool) {
  if (confirmed === dryRun) {
    console.log('Kullanım: --dry-run  |  --yes');
    return 2;
  }
  const progress = await readProgress();
  const { rows, skipped } = await planBackfill(pool, progress);
  const fresh = await countNew(pool, rows);
  console.log(`İlerleme kaydı: ${progress.length}. Atlanan: aynada olmayan hikâye ${skipped.story}, `
    + `kullanıcı ${skipped.user}, yazarın kendisi ${skipped.author}, bitmiş bölüm yok ${skipped.empty}.`);
  console.log(`Tahmini bitiş: ${rows.length} satır; YENİ ${fresh.rows} satır, ${fresh.stories} hikâye, ${fresh.users} okur.`);
  if (dryRun) {
    console.log('Kuru çalıştırma: hiçbir şey yazılmadı.');
    return 0;
  }
  const written = await applyBackfill(pool, rows);
  console.log(`Yazıldı: ${written} satır.${written ? ' Sonraki gecelik Sadık Okur turu bildirimsiz.' : ''}`);
  return 0;
}

const pool = createPool();
main(pool)
  .then(code => { process.exitCode = code; })
  .catch(error => { console.error(error.message); process.exitCode = 1; })
  .finally(() => pool.end());
