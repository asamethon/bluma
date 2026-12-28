// Prömiyer (PR 4.8) birim testleri: "burada" sayacı, mesaj doğrulaması, oda durumu ve planlı
// prömiyer duyurusunun türü (premiere_started). Uçlar ve sıra: premiere.test.js.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { announceScheduledChapter } from '../services/chapterAnnounce.js';
import { parseMessage } from '../services/premiereMessages.js';
import { createRoomCounter, roomState } from '../services/premieres.js';
import { seed, setupDb } from './helpers.js';

let pool;
const sent = [];
const notifier = { reportResolved: async () => {}, readerNotices: async notices => { sent.push(...notices); } };

before(async () => {
  pool = await setupDb();
  for (const id of ['yazar', 'r10', 'r11']) await seed.user(pool, id);
  await seed.follow(pool, 'r10', 'yazar');
});
after(async () => { await pool.end(); });

describe('sayaç ve doğrulama', () => {
  it('burada sayısı: son 2 dk yoklayanlar, 3 altı null, 15 sn önbellek', () => {
    let clock = 0;
    const counter = createRoomCounter(() => clock);
    counter.seen('c3', 'a');
    counter.seen('c3', 'b');
    assert.equal(counter.count('c3'), null, '2 kişi gösterilmez');
    counter.seen('c3', 'c');
    assert.equal(counter.count('c3'), null, 'önbellek');
    clock += 16_000;
    assert.equal(counter.count('c3'), 3);
    clock += 125_000;
    counter.seen('c3', 'd');
    clock += 16_000;
    assert.equal(counter.count('c3'), null, '2 dk geçenler düştü');
  });


  it('mesaj: kırpılır, boş/uzun/bozuk paragraf reddedilir, alıntı isteğe bağlı', () => {
    assert.deepEqual(parseMessage({ body: '  merhaba ', quoteText: ' ', paragraphKey: 'p4' }),
      { body: 'merhaba', quoteText: null, paragraphKey: 'p4' });
    assert.throws(() => parseMessage({ body: '   ' }), /empty_body/);
    assert.throws(() => parseMessage({ body: 'ş'.repeat(501) }), /too_long/);
    assert.equal(parseMessage({ body: '😀'.repeat(500) }).body.length, 1000, 'emoji tek karakter sayılır');
    assert.throws(() => parseMessage({ body: 'a', quoteText: 'x'.repeat(301) }), /too_long/);
    assert.throws(() => parseMessage({ body: 'a', paragraphKey: '../x' }), /bad_paragraph/);
  });

  it('oda durumu: pencerede open, süre doldu ya da kapandı closed', () => {
    const now = new Date();
    const at = minutes => new Date(now.getTime() + minutes * 60_000);
    assert.equal(roomState({ starts_at: at(-5), ends_at: at(55), closed_at: null }, now), 'open');
    assert.equal(roomState({ starts_at: at(-61), ends_at: at(-1), closed_at: null }, now), 'closed');
    assert.equal(roomState({ starts_at: at(-5), ends_at: at(55), closed_at: at(-1) }, now), 'closed');
  });
});

describe('planlı prömiyer duyurusu', () => {
  it('aynı alıcılara new_chapter yerine premiere_started (aboneler dahil)', async () => {
    // Aboneler (subscribers) r12 ve r11; okurlar (views) r11. Tekrarsız, aboneler önce.
    const byName = { subscribers: [{ id: 'r12' }, { id: 'r11' }], views: [{ id: 'r11' }] };
    const query = docs => { const q = { where: () => q, limit: () => q, select: () => q, get: async () => ({ docs }) }; return q; };
    const views = { collection: () => ({ doc: () => ({ collection: name => query(byName[name] ?? []) }) }) };
    sent.length = 0;
    await announceScheduledChapter({ pool, firestore: views, notifier }, {
      storyId: 's1', chapterId: 'c3', authorId: 'yazar', storyTitle: 'Son Tren', chapterNumber: 3, premiere: true });
    assert.deepEqual(sent.map(notice => notice.id).sort(), ['premiereStarted_c3_r10', 'premiereStarted_c3_r11', 'premiereStarted_c3_r12']);
    const doc = sent[0].doc;
    assert.deepEqual([doc.type, doc.title, doc.data.premiere, doc.data.i18n.titleKey],
      ['premiere_started', 'Prömiyer başladı', true, 'notifications.premiereStartedTitle']);
    assert.equal(doc.message, 'YAZAR, "Son Tren" hikâyesinin 3. bölümünü yayınladı. Prömiyer sohbeti 1 saat açık.');
  });
});
