// Dönüm noktaları (v4 Faz 4, PR 4.12): sync tespiti (stories + follows kancaları), ilk tam
// eşitlemenin sessiz dolumu, API dakikalık işinin bildirimi (bayrak), tekillik, hesap silme.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { runMilestoneMinute } from '../jobs.js';
import { milestoneNotice } from '../lib/milestones.js';
import { purgeUser } from '../services/accountPurge.js';
import { followerMilestoneHooks } from '../services/milestones.js';
import { storyEventHooks } from '../sync/events.js';
import { upsertRow } from '../sync/tables.js';
import { seed, setupDb } from './helpers.js';

const ON = { milestones: true };
let pool;
const readers = new Map();
const countReaders = async storyId => readers.get(storyId) ?? 0;
const created = new Map();
let failNext = false;
const notifier = {
  // createOnce eşi: var olan kimlik atlanır.
  readerNotices: async list => {
    if (failNext) { failNext = false; return { created: 0, skipped: 0, failed: list.length }; }
    let skipped = 0;
    for (const item of list) {
      if (created.has(item.id)) skipped += 1;
      else created.set(item.id, item.doc);
    }
    return { created: list.length - skipped, skipped, failed: 0 };
  },
};

const row = (id, author, { chapters = 3, views = 0, hidden = false } = {}) => {
  const ids = Array.from({ length: chapters }, (_, i) => `${id}-c${i + 1}`);
  return { id, author_id: author, title: `Hikâye ${id}`, cover_image: null, category: 'mystery',
    chapters_count: chapters, views_count: views, reading_time: 1, is_completed: false, is_adult: false,
    is_hidden: hidden, chapter_ids: ids, chapter_titles: ids, next_chapter_id: null, next_chapter_at: null,
    next_chapter_premiere: false, created_at: new Date(Date.now() - 41 * 86_400_000), updated_at: new Date() };
};
/** mirrorSource gibi: kanca önce, yazım sonra. */
const hooks = () => storyEventHooks(pool, { countReaders });
async function fullSync(rows) {
  await hooks().full(rows);
  for (const item of rows) await upsertRow(pool, 'stories', item);
}
async function live(item) {
  await hooks().upsert(item);
  await upsertRow(pool, 'stories', item);
}
async function follow(follower, followee) {
  await seed.follow(pool, follower, followee);
  await followerMilestoneHooks(pool).afterUpsert({ follower_id: follower, followee_id: followee });
}
const deliver = (flags = ON) => runMilestoneMinute({ pool, notifier, flags });
const reached = async () => (await pool.query(
  'SELECT subject_id, kind, threshold, notice FROM milestones_reached ORDER BY subject_id, kind, threshold')).rows;

before(async () => {
  pool = await setupDb();
  for (const id of ['mert', 'ece', 'yeni', 'gizli']) await seed.user(pool, id, { displayName: id.toUpperCase() });
  for (let i = 0; i < 60; i += 1) await seed.user(pool, `f${i}`);
});
after(() => pool.end());
beforeEach(() => { failNext = false; });

describe('dönüm noktaları', () => {
  it('ilk tam eşitleme: Faz 4 öncesi geçilmiş eşikler sessiz dolar, bildirim yok', async () => {
    readers.set('eski', 120);
    for (let i = 0; i < 12; i += 1) await seed.follow(pool, `f${i}`, 'mert');
    await fullSync([row('eski', 'mert', { chapters: 26, views: 200 }), row('kucuk', 'ece', { chapters: 2, views: 3 })]);
    await followerMilestoneHooks(pool).afterFull([]);
    assert.deepEqual((await reached()).map(r => `${r.subject_id}:${r.kind}:${r.threshold}:${r.notice}`), [
      'eski:chapters:10:silent', 'eski:chapters:25:silent',
      'eski:story_readers:10:silent', 'eski:story_readers:50:silent', 'eski:story_readers:100:silent',
      'mert:followers:10:silent',
    ]);
    assert.deepEqual((await pool.query('SELECT kind FROM milestone_seeded ORDER BY kind')).rows.map(r => r.kind),
      ['chapters', 'followers', 'story_readers']);
    assert.deepEqual(await deliver(), { sent: 0, skipped: 0 });
    assert.equal(created.size, 0);
  });

  it('canlı eşik geçişi → tek bildirim; ikinci kez yok', async () => {
    readers.set('eski', 499);
    await live(row('eski', 'mert', { chapters: 26, views: 640 }));
    assert.equal((await reached()).filter(r => r.notice === 'pending').length, 0, '500 geçilmedi');
    readers.set('eski', 500);
    await live(row('eski', 'mert', { chapters: 26, views: 650 }));
    assert.deepEqual(await deliver(), { sent: 1, skipped: 0 });
    const id = 'milestone_mert_readers_500_eski';
    assert.deepEqual([...created.keys()], [id]);
    const doc = created.get(id);
    assert.equal(doc.type, 'milestone');
    assert.equal(doc.userId, 'mert');
    assert.equal(doc.title, 'Hikâyen 500 okura ulaştı');
    assert.equal(doc.message, '"Hikâye eski" hikâyesini 500 farklı kişi okudu.');
    assert.deepEqual([doc.data.metric, doc.data.value, doc.data.storyId, doc.data.days, doc.data.handle],
      ['readers', 500, 'eski', 41, 'mert']);
    assert.equal(doc.data.i18n.titleKey, 'notifications.milestoneReadersTitle');

    // Aynı eşik yeniden görülür (sayı düşüp çıktı, sync yeniden başladı): yeni satır/bildirim yok.
    await live(row('eski', 'mert', { chapters: 26, views: 660 }));
    await fullSync([row('eski', 'mert', { chapters: 26, views: 700 })]);
    assert.deepEqual(await deliver(), { sent: 0, skipped: 0 });
    assert.equal(created.size, 1);
  });

  it('okur sayımı yalnız viewsCount eşiğe yetişip değişince yapılır', async () => {
    let calls = 0;
    const counting = storyEventHooks(pool, { countReaders: async id => { calls += 1; return countReaders(id); } });
    readers.set('az', 9);
    const story = row('az', 'ece', { views: 9 });
    await counting.upsert(story);
    await upsertRow(pool, 'stories', story);
    assert.equal(calls, 0, 'viewsCount 9 < 10');
    await counting.upsert({ ...story, views_count: 12 });
    await upsertRow(pool, 'stories', { ...story, views_count: 12 });
    assert.equal(calls, 1);
    await counting.upsert({ ...story, views_count: 12, chapters_count: 3 });
    assert.equal(calls, 1, 'viewsCount değişmedi');
  });

  it('bölüm eşiği ve takipçi eşiği; iki eşik birden geçilirse yalnız büyüğü bildirilir', async () => {
    await live(row('yeni1', 'yeni', { chapters: 9 }));
    await live(row('yeni1', 'yeni', { chapters: 26 }));
    for (let i = 12; i < 50; i += 1) await follow(`f${i}`, 'mert');
    assert.deepEqual(await deliver(), { sent: 2, skipped: 1 });
    assert.ok(created.has('milestone_mert_followers_50'));
    assert.ok(created.has('milestone_yeni_chapters_25_yeni1'));
    assert.ok(!created.has('milestone_yeni_chapters_10_yeni1'), 'küçük eşik atlandı');
    const chapters = created.get('milestone_yeni_chapters_25_yeni1');
    assert.equal(chapters.title, '25. bölümünü yayınladın');
    const followers = created.get('milestone_mert_followers_50');
    assert.deepEqual([followers.title, followers.data.metric, followers.data.storyId, followers.data.days],
      ['İlk 50 takipçin', 'followers', undefined, 41]);
  });

  it('bildirim yazımı düşerse satır bekler, sonraki tur yazar (kopya yok)', async () => {
    readers.set('az', 50);
    await live(row('az', 'ece', { views: 60 }));
    failNext = true;
    assert.equal((await deliver()).failed, 1);
    assert.equal((await reached()).find(r => r.subject_id === 'az' && r.threshold === 50).notice, 'pending');
    assert.deepEqual(await deliver(), { sent: 1, skipped: 0 });
    assert.ok(created.has('milestone_ece_readers_50_az'));
  });

  it('bayrak kapalı: tespit eder, bildirim göndermez; bayrak açılınca da eskisi gitmez', async () => {
    const before = created.size;
    await live(row('gizli1', 'gizli', { chapters: 10 }));
    assert.deepEqual(await deliver({}), { sent: 0, skipped: 1 });
    assert.equal((await reached()).find(r => r.subject_id === 'gizli1').notice, 'skipped');
    assert.deepEqual(await deliver(), { sent: 0, skipped: 0 });
    assert.equal(created.size, before);
  });

  it('gizlenen hikâyenin bekleyen eşiği bildirilmez', async () => {
    await live(row('sakli', 'ece', { chapters: 10 }));
    await upsertRow(pool, 'stories', row('sakli', 'ece', { chapters: 10, hidden: true }));
    assert.deepEqual(await deliver(), { sent: 0, skipped: 1 });
  });

  it('bildirim kimliği deterministik: milestone_<uid>_<tür>_<eşik>[_<storyId>]', () => {
    const author = { name: 'Mert', handle: 'mert' };
    assert.equal(milestoneNotice({ userId: 'u', kind: 'followers', threshold: 10, author }).id, 'milestone_u_followers_10');
    const story = { id: 's', title: 'Son Tren' };
    const big = milestoneNotice({ userId: 'u', kind: 'story_readers', threshold: 1000, story, author });
    assert.equal(big.id, 'milestone_u_readers_1000_s');
    assert.equal(big.doc.title, 'Hikâyen 1.000 okura ulaştı');
  });

  it('hesap silme: yazarın eşik kayıtları gider (takipçi + hikâyeleri)', async () => {
    const count = async () => Number((await pool.query(
      "SELECT count(*) AS n FROM milestones_reached WHERE user_id = 'mert' OR subject_id IN ('mert', 'eski')")).rows[0].n);
    assert.ok(await count() > 0);
    const counts = await purgeUser(pool, 'mert');
    assert.ok(counts.milestones > 0);
    assert.equal(await count(), 0);
    assert.ok((await reached()).some(r => r.subject_id === 'az'), 'başkasınınki kalır');
  });
});
