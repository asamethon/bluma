// Deterministik kimlikli dokümanları "bir kez" oluşturur (okuyucu bildirimleri).
// Batch kullanılmaz: tek bir var olan doküman bütün batch'i düşürürdü. Var olan
// atlanır (aynı olay ikinci kez işlendi), diğer hatalar sayılıp günlüğe düşer.
const ALREADY_EXISTS = 6;
const CHUNK = 100;

/**
 * `collection`: Firestore koleksiyon referansı (ya da `doc(id).create(data)` sunan eşi).
 * `items`: { id, doc }; `stamp(doc)`: yazılacak alanlar (zaman damgaları eklenir).
 * Dönen: { created, skipped, failed, failedIds }.
 */
export async function createOnce(collection, items, stamp = doc => doc) {
  const result = { created: 0, skipped: 0, failed: 0, failedIds: [] };
  for (let start = 0; start < items.length; start += CHUNK) {
    const chunk = items.slice(start, start + CHUNK);
    const settled = await Promise.allSettled(chunk.map(item => collection.doc(item.id).create(stamp(item.doc))));
    for (const [index, outcome] of settled.entries()) {
      if (outcome.status === 'fulfilled') result.created += 1;
      else if (outcome.reason?.code === ALREADY_EXISTS) result.skipped += 1;
      else {
        result.failed += 1;
        result.failedIds.push(chunk[index].id);
        console.error('[reader] bildirim yazılamadı:', outcome.reason?.message);
      }
    }
  }
  return result;
}
