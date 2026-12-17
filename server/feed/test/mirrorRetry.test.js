// sync/mirrorSource.js: yazılamayan değişiklik kaybolmaz (Sadık Okur gizlilik anahtarı:
// Firestore true kalırken ayna false kalıyordu). Veritabanı gerektirmez: sahte havuz.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mirrorSource } from '../sync/mirrorSource.js';

const userDoc = (id, data) => ({ id, data: () => data, createTime: null, ref: { parent: { parent: null } } });
const change = (type, doc) => ({ type, doc });

/** users tablosunu taklit eder; `failNext` kadar sonraki satır yazımı hata verir. */
function fakePool() {
  const rows = new Map();
  const pool = { rows, failNext: 0, failFull: 0 };
  pool.query = async (sql, params = []) => {
    if (/INSERT INTO users/.test(sql)) {
      if (pool.failNext > 0) { pool.failNext -= 1; throw new Error('connection timeout'); }
      rows.set(params[0], params[7]);
    }
    if (/DELETE FROM users t/.test(sql)) return { rowCount: 0 };
    return { rows: [], rowCount: 0 };
  };
  pool.connect = async () => ({
    query: async (sql, params) => {
      if (/INSERT INTO users/.test(sql) && pool.failFull > 0) { pool.failFull -= 1; throw new Error('pg restart'); }
      return pool.query(sql, params);
    },
    release() {},
  });
  return pool;
}

function fakeQuery() {
  const query = { listeners: [] };
  query.onSnapshot = (next, onError) => {
    query.listeners.push({ next, onError });
    return () => {};
  };
  query.emit = snapshot => query.listeners.at(-1).next(snapshot);
  return query;
}

const full = docs => ({ docs, docChanges: () => [] });
const live = changes => ({ docs: [], docChanges: () => changes });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function setup(options = {}) {
  const pool = fakePool();
  const query = fakeQuery();
  const { userRow } = await import('../sync/mappers.js');
  const mirror = mirrorSource(pool, { source: 'users', table: 'users', query, toRow: userRow, retryMinMs: 20, ...options });
  return { pool, query, mirror };
}

test('kapat → aç: aç yazılamazsa yeniden denenir ve ayna son değeri taşır', async () => {
  const { pool, query, mirror } = await setup();
  query.emit(full([userDoc('samet', { username: 'samet' })]));
  await mirror.idle();
  assert.equal(pool.rows.get('samet'), true);

  query.emit(live([change('modified', userDoc('samet', { showInLoyalReaders: false }))]));
  await mirror.idle();
  assert.equal(pool.rows.get('samet'), false);

  pool.failNext = 1;
  query.emit(live([change('modified', userDoc('samet', { showInLoyalReaders: true }))]));
  await mirror.idle();
  assert.equal(pool.rows.get('samet'), false, 'ilk deneme düştü');
  assert.equal(mirror.pendingRetries(), 1);

  await sleep(60);
  await mirror.idle();
  assert.equal(pool.rows.get('samet'), true, 'yeniden deneme son değeri yazdı');
  assert.equal(mirror.pendingRetries(), 0);
});

test('aynı görüntüde bir satırın hatası diğer satırları durdurmaz', async () => {
  const { pool, query, mirror } = await setup();
  query.emit(full([]));
  await mirror.idle();
  pool.failNext = 1;
  query.emit(live([
    change('added', userDoc('bozuk', {})),
    change('added', userDoc('samet', { showInLoyalReaders: false })),
  ]));
  await mirror.idle();
  assert.equal(pool.rows.get('samet'), false);
  await sleep(60);
  await mirror.idle();
  assert.equal(pool.rows.get('bozuk'), true);
});

test('bekleyen eski değişiklik, aynı satırın yeni değişikliği yazılınca düşer', async () => {
  const { pool, query, mirror } = await setup({ retryMinMs: 10_000 });
  query.emit(full([]));
  await mirror.idle();
  pool.failNext = 1;
  query.emit(live([change('modified', userDoc('samet', { showInLoyalReaders: false }))]));
  await mirror.idle();
  query.emit(live([change('modified', userDoc('samet', { showInLoyalReaders: true }))]));
  await mirror.idle();
  assert.equal(pool.rows.get('samet'), true);
  assert.equal(mirror.pendingRetries(), 0, 'eski false bir daha yazılmaz');
});

test('tam eşitleme yazılamazsa dinleyici yeniden kurulur', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { pool, query, mirror } = await setup();
  pool.failFull = 1;
  query.emit(full([userDoc('samet', { showInLoyalReaders: false })]));
  await mirror.idle();
  assert.equal(query.listeners.length, 1);
  t.mock.timers.tick(10_000);
  assert.equal(query.listeners.length, 2, 'yeni dinleyici');
  query.emit(full([userDoc('samet', { showInLoyalReaders: false })]));
  await mirror.idle();
  assert.equal(pool.rows.get('samet'), false);
});

test('denetim: alan yoksa açık sayılır, farklar yönüyle ayrılır', async () => {
  const { compareLoyalVisibility } = await import('../services/loyalVisibilityAudit.js');
  const r = compareLoyalVisibility(
    new Map([['a', undefined], ['b', false], ['samet', true], ['c', false], ['yeni', true]]),
    new Map([['a', true], ['b', false], ['samet', false], ['c', true], ['silinmis', true]]),
  );
  assert.deepEqual(r.offInMirrorOnly, ['samet']);
  assert.deepEqual(r.onInMirrorOnly, ['c']);
  assert.deepEqual(r.missingInMirror, ['yeni']);
  assert.deepEqual(r.extraInMirror, ['silinmis']);
  assert.equal(r.hiddenInFirestore, 2);
});
