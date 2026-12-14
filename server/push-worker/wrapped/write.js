// Wrapped 2026: kullanıcı özetlerini batch'lerle yazar (db dışarıdan verilir; testte sahte db).
import { MAX_DOC_BYTES, docBytes } from './size.js';

const BATCH = 400;

/**
 * targets: [[uid, doc]]. 900 KiB üstü doküman yazılmaz (uid + boyut loglanır);
 * hata veren batch loglanır, koşu sürer. Dönüş: { written, skipped, failed }.
 */
export async function writeUserDocs(db, targets, { log = console.log, batchSize = BATCH } = {}) {
  const fits = [];
  const skipped = [];
  for (const [uid, doc] of targets) {
    const bytes = docBytes(doc);
    if (bytes > MAX_DOC_BYTES) {
      skipped.push(uid);
      log(`ATLANDI ${uid}: ${bytes} bayt (sınır ${MAX_DOC_BYTES})`);
    } else {
      fits.push([uid, doc]);
    }
  }

  let written = 0;
  const failed = [];
  for (let i = 0; i < fits.length; i += batchSize) {
    const chunk = fits.slice(i, i + batchSize);
    const batch = db.batch();
    for (const [uid, doc] of chunk) batch.set(db.doc(`users/${uid}/wrapped/2026`), doc);
    try {
      await batch.commit();
      written += chunk.length;
    } catch (error) {
      failed.push(...chunk.map(([uid]) => uid));
      log(`BATCH HATASI ${i + 1}–${i + chunk.length} (${chunk[0][0]} … ${chunk.at(-1)[0]}): ${error?.message ?? error}`);
    }
  }
  return { written, skipped, failed };
}
