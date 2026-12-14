// Bluma Wrapped 2026: kullanıcı başına yıl özeti (ham sayılar) + topluluk sayıları.
//
//   node wrapped-2026.js                  # kuru çalıştırma: rapor, HİÇBİR ŞEY yazmaz
//   node wrapped-2026.js --uid <id>       # tek kullanıcının dokümanını yazdırır (yazmaz)
//   node wrapped-2026.js --apply          # herkesi yazar (tekrar çalıştırılabilir: üzerine yazar)
//   node wrapped-2026.js --uid <id> --apply
//
// 900 KiB üstü özet yazılmaz (uid + boyut loglanır), hata veren batch loglanıp
// geçilir; ikisinden biri olduysa çıkış kodu 1.
//
// Yazılanlar:
//   users/{uid}/wrapped/2026   kullanıcının kendi özeti (yalnız o okur)
//   stats/community-2026       topluluk sayıları (giriş yapmış herkes okur)
//   config/wrapped             görünürlük anahtarı; YOKSA varsayılanla oluşturulur, varsa dokunulmaz
//                              (testers: [uid] elle eklenir; o hesaplar pencereden bağımsız görür)
// Sözleşme: features/wrapped/types.ts. Kart/metin seçimi istemcide.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { collect } from './wrapped/collect.js';
import { computeWrapped } from './wrapped/compute.js';
import { buildReport } from './wrapped/report.js';
import { docBytes } from './wrapped/size.js';
import { writeUserDocs } from './wrapped/write.js';

const app = initializeApp({ credential: applicationDefault() });
const db = getFirestore(app);

const APPLY = process.argv.includes('--apply');
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? null : process.argv[i + 1];
};
const ONLY = arg('uid');

/** 20 Aralık 00:00 – 15 Ocak 23:59 (İstanbul). */
const DEFAULT_CONFIG = { enabled: true, startsAt: '2026-12-19T21:00:00.000Z', endsAt: '2027-01-15T21:00:00.000Z' };

/** Yazar; atlanan ya da başarısız kullanıcı varsa false. */
async function write({ docs, community }) {
  const targets = ONLY ? [[ONLY, docs.get(ONLY)]] : [...docs];
  const { written, skipped, failed } = await writeUserDocs(db, targets);
  await db.doc('stats/community-2026').set(community);
  const config = db.doc('config/wrapped');
  if (!(await config.get()).exists) {
    await config.set(DEFAULT_CONFIG);
    console.log('config/wrapped oluşturuldu:', JSON.stringify(DEFAULT_CONFIG));
  }
  console.log(`Yazıldı: ${written}/${targets.length} kullanıcı özeti + stats/community-2026.`);
  console.log(`Atlanan (900 KiB üstü): ${skipped.length}  · başarısız uid: ${failed.length}`);
  return skipped.length === 0 && failed.length === 0;
}

async function main() {
  const now = Date.now();
  const raw = await collect(db, getAuth(app));
  const result = computeWrapped(raw, { now });

  if (ONLY) {
    if (!result.docs.has(ONLY)) throw new Error(`${ONLY}: üye sayılmıyor (users dokümanı ya da Auth kaydı yok, ya da hesap kapalı).`);
    console.log(JSON.stringify(result.docs.get(ONLY), null, 2));
    console.log(`Boyut: ${docBytes(result.docs.get(ONLY))} bayt`);
    console.log('Topluluk:', JSON.stringify(result.community));
  } else {
    console.log(buildReport({ ...result, reads: raw.reads }, { now }));
  }

  if (!APPLY) {
    console.log('\nKURU ÇALIŞTIRMA: hiçbir şey yazılmadı. Yazmak için --apply.');
    return true;
  }
  return write(result);
}

main()
  .then((ok) => process.exit(ok ? 0 : 1))
  .catch((error) => {
    console.error('Wrapped hesaplaması başarısız:', error);
    process.exit(1);
  });
