// Silinmiş hesabın Akış (Postgres) izlerini elle temizler. Normalde sync bunu
// users/{uid} silinince kendisi yapar (sync/userHooks.js); bu araç kaçırılmış
// silmeler ve bu özellikten ÖNCE silinmiş hesaplar için.
//
//   node purge-user.js --uid <uid> [--uid <uid2> ...]          ne silineceğini sayar
//   node purge-user.js --uid <uid> --yes                        siler
//   node purge-user.js --orphans                                aynada olmayan izli kimlikler
//   node purge-user.js --orphans --yes                          hepsini siler
//
// --uid ile verilen kullanıcı aynada (users) hâlâ varsa SİLİNMEZ: hesap
// Firestore'da yaşıyor demektir. Geri alınamaz; gecelik yedek: cron/pg-backup.sh.
// Sunucuda: sudo -u bluma_feed env PGHOST=/var/run/postgresql PGDATABASE=bluma_feed node purge-user.js ...
import { createPool } from './db.js';
import { findOrphans, purgeUser } from './services/accountPurge.js';

const argv = process.argv.slice(2);
const uids = argv.flatMap((arg, i) => (arg === '--uid' && argv[i + 1] ? [argv[i + 1]] : []));
const orphans = argv.includes('--orphans');
const confirmed = argv.includes('--yes');

async function main(pool) {
  if (!uids.length && !orphans) {
    console.log('Kullanım: --uid <uid> [...] [--yes]  |  --orphans [--yes]');
    return 2;
  }
  const targets = orphans ? await findOrphans(pool) : uids;
  const { rows: [{ users }] } = await pool.query('SELECT count(*) AS users FROM users');
  console.log(`Aynada ${users} kullanıcı. Hedef: ${targets.length} kimlik.`);
  if (orphans && users === 0) {
    console.error('users aynası boş: sync çalışmıyor olabilir, yetim listesi güvenilmez. Durduruldu.');
    return 1;
  }
  const { rows: living } = await pool.query('SELECT id FROM users WHERE id = ANY ($1)', [targets]);
  const alive = new Set(living.map(row => row.id));
  for (const uid of targets) {
    if (alive.has(uid)) {
      console.log(`  ${uid}: aynada hâlâ var (hesap yaşıyor), atlandı`);
      continue;
    }
    if (!confirmed) {
      console.log(`  ${uid}: silinecek`);
      continue;
    }
    const counts = await purgeUser(pool, uid);
    console.log(`  ${uid}:`, Object.entries(counts).filter(([, n]) => n).map(([k, n]) => `${k}:${n}`).join(' ') || 'iz yok');
  }
  if (!confirmed) console.log('\nDeneme: hiçbir şey silinmedi. Silmek için --yes ekle.');
  return 0;
}

const pool = createPool();
main(pool)
  .then(code => { process.exitCode = code; })
  .catch(error => { console.error('Hata:', error.message); process.exitCode = 1; })
  .finally(() => pool.end());
