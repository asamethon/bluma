// sync/titleGuard.js: adı küfürlü hikâye gizlenir, adı düzelince geri açılır. Veritabanı gerektirmez.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hideBlockedTitle, titleGuardHooks } from '../sync/titleGuard.js';

function fakeFirestore(initial) {
  const docs = new Map(Object.entries(initial));
  const transactions = { count: 0 };
  const ref = path => ({ path });
  const firestore = {
    collection: name => ({ doc: id => ref(`${name}/${id}`) }),
    runTransaction: async work => {
      transactions.count += 1;
      return work({
        get: async r => ({ exists: docs.has(r.path), data: () => docs.get(r.path) }),
        update: (r, values) => docs.set(r.path, { ...docs.get(r.path), ...values }),
        set: (r, values) => docs.set(r.path, values),
        delete: r => docs.delete(r.path),
      });
    },
  };
  return { docs, firestore, transactions };
}

function setup(initial) {
  const sent = [];
  const notifier = { recipientProfiles: async () => new Map([['yazar', { language: 'tr' }]]), readerNotices: async items => { sent.push(...items); } };
  const fake = fakeFirestore(initial);
  const hooks = titleGuardHooks(fake.firestore, notifier);
  /** Aynanın yaptığı gibi: dokümandan satır üretir, süzgeçten geçirir, kancayı çağırır. */
  const sync = async (id = 's1') => {
    const data = fake.docs.get(`stories/${id}`);
    const row = hideBlockedTitle({ id, author_id: 'yazar', title: data.title, is_hidden: data.isHidden === true });
    await hooks.afterUpsert(row);
    return row;
  };
  return { ...fake, hooks, sent, sync };
}

test('küfürlü ad: aynaya gizli yazılır, Firestore gizlenir, yazara tek bildirim gider', async () => {
  const { docs, sent, sync } = setup({ 'stories/s1': { title: 'yarak' } });
  assert.equal((await sync()).is_hidden, true);
  assert.equal(docs.get('stories/s1').isHidden, true);
  assert.equal(docs.get('titleGuardHides/s1').authorId, 'yazar');
  await sync();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].doc.userId, 'yazar');
  assert.doesNotMatch(sent[0].doc.message, /yarak/);
});

test('ad düzelince hikâye kendiliğinden açılır, kayıt silinir', async () => {
  const { docs, sync } = setup({ 'stories/s1': { title: 'yarak' } });
  await sync();
  docs.set('stories/s1', { ...docs.get('stories/s1'), title: 'Gece Yarısı' });
  await sync();
  assert.equal(docs.get('stories/s1').isHidden, false);
  assert.equal(docs.has('titleGuardHides/s1'), false);
});

test('elle gizlenen hikâye geri açılmaz', async () => {
  const { docs, sent, sync } = setup({ 'stories/s1': { title: 'yarak', isHidden: true } });
  await sync();
  docs.set('stories/s1', { title: 'Gece Yarısı', isHidden: true });
  await sync();
  assert.equal(docs.get('stories/s1').isHidden, true);
  assert.equal(sent.length, 0);
});

test('adı temiz ve görünür hikâyede Firestore okunmaz; tam eşitleme eskileri de yakalar', async () => {
  const { docs, hooks, sync, transactions } = setup({ 'stories/s1': { title: 'Klasik Bir Aşk' }, 'stories/s2': { title: 'Orospu' } });
  await sync();
  assert.equal(transactions.count, 0);
  await hooks.afterFull([hideBlockedTitle({ id: 's2', author_id: 'yazar', title: 'Orospu', is_hidden: false })]);
  assert.equal(docs.get('stories/s2').isHidden, true);
});

test('bildirim ya da Firestore hatası aynayı durdurmaz', async () => {
  const hooks = titleGuardHooks({ collection: () => ({ doc: () => ({}) }), runTransaction: async () => { throw new Error('unavailable'); } }, {});
  await hooks.afterUpsert({ id: 's1', author_id: 'yazar', title: 'yarak', is_hidden: true });
});
