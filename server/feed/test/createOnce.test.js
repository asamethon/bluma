// Okuyucu bildirimlerinin "bir kez" yazımı: var olan kimlik atlanır, batch düşmez.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOnce } from '../lib/createOnce.js';

/** Firestore koleksiyonu eşi: create var olan kimlikte ALREADY_EXISTS (6) fırlatır. */
function fakeCollection(existing = [], failing = []) {
  const docs = new Map(existing.map(id => [id, { old: true }]));
  return {
    docs,
    doc: id => ({
      create: async data => {
        if (failing.includes(id)) throw Object.assign(new Error('ağ'), { code: 14 });
        if (docs.has(id)) throw Object.assign(new Error('var'), { code: 6 });
        docs.set(id, data);
      },
    }),
  };
}

describe('createOnce', () => {
  it('yeni kimlikleri yazar, var olanı atlar, ötekileri düşürmez', async () => {
    const collection = fakeCollection(['b']);
    const items = ['a', 'b', 'c'].map(id => ({ id, doc: { userId: id } }));
    const result = await createOnce(collection, items, doc => ({ ...doc, stamped: true }));
    assert.deepEqual(result, { created: 2, skipped: 1, failed: 0, failedIds: [] });
    assert.deepEqual(collection.docs.get('a'), { userId: 'a', stamped: true });
    assert.deepEqual(collection.docs.get('b'), { old: true }, 'var olan değişmez');
  });

  it('aynı liste ikinci kez: hepsi atlanır', async () => {
    const collection = fakeCollection();
    const items = [{ id: 'x', doc: {} }, { id: 'y', doc: {} }];
    await createOnce(collection, items);
    assert.deepEqual(await createOnce(collection, items), { created: 0, skipped: 2, failed: 0, failedIds: [] });
  });

  it('başka hata sayılır, kalanlar yazılır; 100 kayıtlık dilimler', async () => {
    const collection = fakeCollection([], ['k3']);
    const items = Array.from({ length: 205 }, (_, i) => ({ id: `k${i}`, doc: {} }));
    assert.deepEqual(await createOnce(collection, items), { created: 204, skipped: 0, failed: 1, failedIds: ['k3'] });
  });
});
