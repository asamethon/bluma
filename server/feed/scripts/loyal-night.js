// Gecelik Sadık Okur işini ELLE bir kez koşturur (yerel deneme; plan §8 4.11 "gece işini elle
// koştur"). API süreci her gece 03:30'da (İstanbul) aynısını yapar (jobs.js).
//
//   DATABASE_URL=postgres://bluma@localhost:5433/bluma_feed_dev node scripts/loyal-night.js [--notify]
//
// Varsayılan bildirimsiz (bayrak kapalı gibi). --notify: `loyalReaders` bayrağı açık gibi
// davranır ve bildirimleri Firestore'a yazar: yalnız FIRESTORE_EMULATOR_HOST ile (emülatör).
// Dolum gecesi (loyal_job_state.silent_next) her durumda bildirimsizdir.
import { createPool } from '../db.js';
import { firestoreNotifier } from '../lib/firestoreNotifier.js';
import { runLoyalNight } from '../services/loyalRanking.js';
import { assertLocalDevDb } from './localDb.js';

const notify = process.argv.includes('--notify');

async function main() {
  assertLocalDevDb(process.env.DATABASE_URL);
  if (notify && !process.env.FIRESTORE_EMULATOR_HOST) throw new Error('--notify yalnız FIRESTORE_EMULATOR_HOST ile (emülatör).');
  const pool = createPool();
  try {
    const result = await runLoyalNight({ pool, notifier: firestoreNotifier, flags: { loyalReaders: notify } });
    console.log(result ? JSON.stringify(result) : 'Başka bir koşu sürüyor.');
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
