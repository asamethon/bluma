// Bildirim izin listesi (v4 Faz 4, PR 4.12b): NOTICE_ALLOWLIST ayrıştırma; Sadık Okur ve dönüm
// noktası bildirimleri yalnız listedekilere, diğerleri bekler; liste kalkınca bekleyen gider
// (dönüm noktasında konu + tür başına yalnız en büyük eşik); LIMIT takılması; liste yokken eski
// davranış; bayrak kapalıyken eski davranış (skipped / duyuruldu).
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { allowlistLogLine, parseAllowlist } from '../lib/noticeAllowlist.js';
import { runLoyalNight } from '../services/loyalRanking.js';
import { deliverMilestones } from '../services/milestoneDelivery.js';
import { seed, setupDb } from './helpers.js';

let pool;
const sent = new Map();
let calls = 0;
const notifier = {
  readerNotices: async list => {
    calls += 1;
    const fresh = list.filter(item => !sent.has(item.id));
    for (const item of fresh) sent.set(item.id, item.doc);
    return { created: fresh.length, skipped: list.length - fresh.length, failed: 0 };
  },
};
const LIST = ['ic', 'yazar1', 'olmayan'];

before(async () => {
  pool = await setupDb();
  for (const id of ['yazar', 'ic', 'dis', 'gecici', 'x1', 'x2', 'x3', 'yazar1', 'yazar2']) await seed.user(pool, id);
  await seed.story(pool, 's1', 'yazar', { chapters: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'] });
});
after(() => pool.end());
beforeEach(() => { calls = 0; });

describe('NOTICE_ALLOWLIST ayrıştırma', () => {
  it('boşluk kırpılır, boş öğe ve tekrar atılır', () => {
    assert.deepEqual(parseAllowlist(' a , b,,c ,  ,a'), ['a', 'b', 'c']);
    assert.deepEqual(parseAllowlist('tek'), ['tek']);
  });

  it('ayarlı değil ya da boş → null (süzgeç yok)', () => {
    for (const raw of [undefined, null, '', '   ', ' , ,']) assert.equal(parseAllowlist(raw), null);
  });

  it('log satırı uid yazmaz', () => {
    assert.equal(allowlistLogLine(['gizli-uid-1', 'gizli-uid-2']), '[notices] izin listesi: 2 uid');
    assert.equal(allowlistLogLine(null), '[notices] izin listesi yok, herkese');
  });
});

describe('Sadık Okur + izin listesi', () => {
  const ON = { loyalReaders: true };
  const night = (noticeAllowlist, flags = ON) => runLoyalNight({ pool, notifier, flags, noticeAllowlist });
  const finish = async (user, count) => {
    for (let i = 1; i <= count; i += 1) {
      await pool.query('INSERT INTO chapter_finishes (story_id, chapter_id, user_id) VALUES ($1, $2, $3)',
        ['s1', `c${i}`, user]);
    }
  };
  const pending = async () => (await pool.query(
    'SELECT user_id FROM loyal_readers WHERE NOT announced ORDER BY user_id')).rows.map(row => row.user_id);

  it('dolum gecesi bildirimsiz (izin listesinden bağımsız)', async () => {
    assert.equal((await night(LIST)).silent, true);
  });

  it('listedekine gider, listede olmayanın satırı duyurulmamış bekler', async () => {
    await finish('ic', 5);
    await finish('dis', 4);
    await finish('gecici', 3);
    const result = await night(LIST);
    assert.equal(result.notified, 1);
    assert.deepEqual([...sent.keys()], ['loyalReader_ic_s1']);
    assert.deepEqual(await pending(), ['dis', 'gecici']);
  });

  it('sonraki gece bekleyenler yeniden okunmaz (bildirim çağrısı yok)', async () => {
    assert.equal((await night(LIST)).notified, 0);
    assert.equal(calls, 0);
    assert.deepEqual(await pending(), ['dis', 'gecici']);
  });

  it('bekleyen biri sıralamadan düşerse liste kalkınca da bildirim almaz', async () => {
    for (const id of ['x1', 'x2', 'x3']) await finish(id, 6);
    await night(LIST);
    assert.deepEqual(await pending(), ['dis', 'x1', 'x2', 'x3'], 'gecici listeden düştü, satırı silindi');
    const result = await night(null);
    assert.equal(result.notified, 4);
    assert.ok(sent.has('loyalReader_dis_s1'));
    assert.ok(!sent.has('loyalReader_gecici_s1'));
    assert.deepEqual(await pending(), []);
  });

  it('bayrak kapalı: eski davranış, herkes duyuruldu sayılır', async () => {
    await pool.query("UPDATE loyal_readers SET announced = false WHERE user_id = 'dis'");
    await night(LIST, {});
    assert.deepEqual(await pending(), []);
  });
});

describe('dönüm noktası + izin listesi', () => {
  const ON = { milestones: true };
  const deliver = (noticeAllowlist, flags = ON) => deliverMilestones({ pool, notifier, flags, noticeAllowlist });
  const reach = (user, threshold, minutesAgo = 10) => pool.query(
    `INSERT INTO milestones_reached (subject_id, kind, threshold, user_id, value, reached_at)
     VALUES ($1, 'followers', $2, $1, $2, now() - make_interval(mins => $3))`, [user, threshold, minutesAgo]);
  const notice = async user => (await pool.query(
    'SELECT threshold, notice FROM milestones_reached WHERE user_id = $1 ORDER BY threshold', [user]))
    .rows.map(row => `${row.threshold}:${row.notice}`);

  it('listedekine gider, listede olmayanınki pending kalır', async () => {
    await reach('yazar1', 10);
    await reach('yazar2', 10, 20);
    await reach('yazar2', 50, 15);
    assert.deepEqual(await deliver(LIST), { sent: 1, skipped: 0 });
    assert.ok(sent.has('milestone_yazar1_followers_10'));
    assert.deepEqual(await notice('yazar2'), ['10:pending', '50:pending']);
  });

  it('100+ listede olmayan bekleyen satır listedekini takmaz', async () => {
    await pool.query(
      `INSERT INTO milestones_reached (subject_id, kind, threshold, user_id, value, reached_at)
       SELECT 'kalabalik' || i, 'followers', 10, 'kalabalik' || i, 10, now() - interval '1 day'
         FROM generate_series(1, 150) AS i`);
    await reach('yazar1', 50, 1);
    assert.deepEqual(await deliver(LIST), { sent: 1, skipped: 0 });
    assert.ok(sent.has('milestone_yazar1_followers_50'));
    const { rows: [left] } = await pool.query(
      "SELECT count(*)::int AS n FROM milestones_reached WHERE notice = 'pending' AND user_id LIKE 'kalabalik%'");
    assert.equal(left.n, 150);
  });

  it('liste kalkınca bekleyen gider: konu + tür başına yalnız en büyük eşik', async () => {
    await pool.query("DELETE FROM milestones_reached WHERE user_id LIKE 'kalabalik%'");
    assert.deepEqual(await deliver(null), { sent: 1, skipped: 1 });
    assert.ok(sent.has('milestone_yazar2_followers_50'));
    assert.ok(!sent.has('milestone_yazar2_followers_10'));
    assert.deepEqual(await notice('yazar2'), ['10:skipped', '50:sent']);
  });

  it('liste yokken eski davranış: herkese gider', async () => {
    await reach('yazar2', 100);
    await reach('yazar1', 100);
    assert.deepEqual(await deliver(undefined), { sent: 2, skipped: 0 });
  });

  it('bayrak kapalı: listeden bağımsız bekleyenler skipped (eski davranış)', async () => {
    await reach('yazar1', 500);
    await reach('yazar2', 500);
    assert.deepEqual(await deliver(LIST, {}), { sent: 0, skipped: 2 });
    assert.deepEqual(await notice('yazar2'), ['10:skipped', '50:sent', '100:sent', '500:skipped']);
  });
});
