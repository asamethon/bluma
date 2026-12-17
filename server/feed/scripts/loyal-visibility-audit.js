// SALT OKUNUR denetim: "Sadık Okur listelerinde görün" ayarının aynası doğru mu?
// Firestore `users/{uid}.showInLoyalReaders` (yoksa açık) ile Postgres
// `users.show_in_loyal_readers` karşılaştırılır; farklı olanlar SAYILIR, hiçbir şey yazılmaz
// (Postgres okuması READ ONLY transaction içinde). Kök neden ve düzeltme: sync/mirrorSource.js.
//
//   node scripts/loyal-visibility-audit.js          sayılar
//   node scripts/loyal-visibility-audit.js --ids    sayılar + farklı olan uid'ler
//
// Gerekenler: Postgres (DATABASE_URL ya da PG*), Firestore Admin kimliği
// (GOOGLE_APPLICATION_CREDENTIALS; emülatörde FIRESTORE_EMULATOR_HOST). Çıkış kodu: fark yoksa 0, varsa 1.
// Not: canlı sync o anda bir değişikliği yazıyor olabilir; tek tük fark çıkarsa bir dakika sonra tekrar koş.
import { createPool } from '../db.js';
import { adminFirestore } from '../lib/firestoreNotifier.js';
import { compareLoyalVisibility } from '../services/loyalVisibilityAudit.js';

const showIds = process.argv.includes('--ids');

async function readFirestore() {
  const snapshot = await adminFirestore().collection('users').select('showInLoyalReaders').get();
  return new Map(snapshot.docs.map(doc => [doc.id, doc.get('showInLoyalReaders')]));
}

async function readMirror(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN READ ONLY');
    const { rows } = await client.query('SELECT id, show_in_loyal_readers FROM users');
    await client.query('ROLLBACK');
    return new Map(rows.map(row => [row.id, row.show_in_loyal_readers]));
  } finally {
    client.release();
  }
}

async function main() {
  const pool = createPool();
  try {
    const [firestore, mirror] = await Promise.all([readFirestore(), readMirror(pool)]);
    const r = compareLoyalVisibility(firestore, mirror);
    const lines = [
      ['Firestore kullanıcı', r.firestoreUsers],
      ['Postgres (ayna) kullanıcı', r.mirrorUsers],
      ['Firestore\'da kapalı (false)', r.hiddenInFirestore],
      ['FARK: Firestore açık, ayna kapalı', r.offInMirrorOnly.length],
      ['FARK: Firestore kapalı, ayna açık', r.onInMirrorOnly.length],
      ['Aynada olmayan kullanıcı', r.missingInMirror.length],
      ['Firestore\'da olmayan ayna satırı', r.extraInMirror.length],
    ];
    for (const [label, value] of lines) console.log(`${label.padEnd(36)} ${value}`);
    const differing = r.offInMirrorOnly.length + r.onInMirrorOnly.length;
    if (showIds) {
      for (const [label, ids] of [['açık/kapalı', r.offInMirrorOnly], ['kapalı/açık', r.onInMirrorOnly],
        ['aynada yok', r.missingInMirror], ['Firestore\'da yok', r.extraInMirror]]) {
        if (ids.length) console.log(`${label}: ${ids.join(' ')}`);
      }
    }
    console.log(differing ? `Toplam fark: ${differing}. Hiçbir şey yazılmadı.` : 'Fark yok. Hiçbir şey yazılmadı.');
    return differing ? 1 : 0;
  } finally {
    await pool.end();
  }
}

main().then(code => process.exit(code), error => {
  console.error('Denetim başarısız:', error.message);
  process.exit(2);
});
