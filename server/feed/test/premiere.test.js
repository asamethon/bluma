// Prömiyer odası (v4 Faz 4, PR 4.8), Postgres kısmı: sync'in odayı açması, kapı, İlk okurlar
// sırası (eşzamanlı 60 bitiş), mesajlar, engel, silme, şikâyet, hız sınırı, özet, bayrak,
// kapanış (özet dondurma + bildirim). Firestore'a taşıma: premiereMove.test.js (emülatör).
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { runPremiereMinute } from '../jobs.js';
import { storyEventHooks } from '../sync/events.js';
import { storyRow } from '../sync/mappers.js';
import { upsertRow } from '../sync/tables.js';
import { seed, setupDb, startApp } from './helpers.js';

let pool;
let api;
let off;
let strict;
const sent = [];
const notifier = { reportResolved: async () => {}, readerNotices: async notices => { sent.push(...notices); } };
const READERS = Array.from({ length: 60 }, (_, i) => `r${i + 1}`);
const PLAN = { chapterId: 'c3', number: 3, title: 'Üçüncü Durak', publishAt: new Date(Date.now() - 60_000), premiere: true };
const fakeDoc = (id, data) => ({ id, data: () => data, createTime: null, updateTime: null, ref: { parent: { parent: null } } });
const storyDoc = data => fakeDoc('s1', { authorId: 'yazar', title: 'Son Tren', isPublished: true, ...data });
const room = (path = '') => `/v1/premieres/c3${path}`;
const finish = (as, chapterId = 'c3') => api.call('POST', `/v1/chapters/${chapterId}/finish`, { as, body: { storyId: 's1' } });
const say = (as, body) => api.call('POST', room('/messages'), { as, body: typeof body === 'string' ? { body } : body });

before(async () => {
  pool = await setupDb();
  api = await startApp(pool, { notifier, flags: { feed: true, premiere: true } });
  off = await startApp(pool, { notifier, flags: { feed: true } });
  strict = await startApp(pool, { notifier, flags: { feed: true, premiere: true }, limitScale: 1 });
  for (const id of ['yazar', 'engelli', 'kaba', 'hassas', 'gec', ...READERS]) await seed.user(pool, id);
  await seed.block(pool, 'yazar', 'engelli');
  await seed.block(pool, 'hassas', 'kaba');
  // Hatırlat diyenler, plan dururken (yayında releaseChapter siler).
  const planned = storyRow(storyDoc({ chaptersCount: 2, chapterIds: ['c1', 'c2'], nextChapter: PLAN }));
  await upsertRow(pool, 'stories', planned);
  for (const id of ['r1', 'r2', 'r3', 'gec']) {
    await pool.query(`INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ('s1', 'c3', $1, 'reminder')`, [id]);
  }
});
after(async () => { await Promise.all([api.close(), off.close(), strict.close()]); await pool.end(); });

describe('oda açılışı (sync)', () => {
  it('prömiyerli plan yayına girince oda açılır, Hatırlat kopyalanır; ikinci olay kopya açmaz', async () => {
    const hooks = storyEventHooks(pool, { notifier });
    const published = storyRow(storyDoc({ chaptersCount: 3, chapterIds: ['c1', 'c2', 'c3'], nextChapter: null }));
    await hooks.upsert(published);
    await upsertRow(pool, 'stories', published);
    const { rows: [premiere] } = await pool.query('SELECT * FROM premieres');
    assert.deepEqual([premiere.chapter_id, premiere.story_id, premiere.author_id, premiere.reminded], ['c3', 's1', 'yazar', 4]);
    assert.equal(Math.round((premiere.ends_at - premiere.starts_at) / 60_000), 60, '1 saat');
    assert.equal((await pool.query('SELECT count(*) AS n FROM chapter_watchers')).rows[0].n, 0, 'releaseChapter sildi');
    assert.equal(sent.filter(notice => notice.doc.type === 'chapter_reminder').length, 4);
    await hooks.full([published]);
    assert.equal((await pool.query('SELECT count(*) AS n FROM premieres')).rows[0].n, 1);
  });
});

describe('kapı ve İlk okurlar', () => {
  it('bitirmeyen kilitli, yazar her zaman girer, yazarla engelli 404, misafir 401', async () => {
    assert.equal((await api.call('GET', room())).status, 401);
    assert.equal((await api.call('GET', room(), { as: 'engelli' })).status, 404);
    const locked = await api.call('GET', room(), { as: 'r1' });
    assert.deepEqual([locked.status, locked.body.state, locked.body.moveNoticeKey], [200, 'locked', 'reader.premiere.moveNotice']);
    assert.equal((await api.call('GET', room('/messages'), { as: 'r1' })).body.error, 'locked');
    assert.equal((await say('r1', 'selam')).status, 403);
    const author = await api.call('GET', room(), { as: 'yazar' });
    assert.deepEqual([author.body.state, author.body.isAuthor], ['open', true]);
    assert.equal((await say('engelli', 'selam')).status, 404, 'engellenen mesaj atamaz');
  });

  it('60 eşzamanlı bitiş: sıralar 1-50 çakışmasız, 51+ sırasız; tekrar aynı sıra; yazar sırasız', async () => {
    const results = await Promise.all(READERS.map(id => finish(id)));
    assert.ok(results.every(res => res.status === 200));
    const ranks = results.map(res => res.body.firstReaderRank).filter(Boolean).sort((a, b) => a - b);
    assert.deepEqual(ranks, Array.from({ length: 50 }, (_, i) => i + 1));
    const { rows } = await pool.query(`SELECT count(*) AS n, count(DISTINCT rank) AS ranks FROM premiere_first_readers`);
    assert.deepEqual([rows[0].n, rows[0].ranks], [50, 50]);
    const ranked = READERS[results.findIndex(res => res.body.firstReaderRank === 7)];
    assert.equal((await finish(ranked)).body.firstReaderRank, 7, 'aynı kişi aynı sıra');
    assert.equal((await finish('yazar')).body.firstReaderRank, undefined);
    const badges = await pool.query(`SELECT count(*) AS n FROM reader_badges WHERE kind = 'first_reader' AND chapter_id = 'c3'`);
    assert.equal(badges.rows[0].n, 50);
    assert.equal((await finish('r1', 'c1')).body.firstReaderRank, undefined, 'prömiyersiz bölüm');
  });
});

describe('mesajlar', () => {
  it('gönder, listele (son 50 + after), alıntı; yazar ve Sadık Okur işaretli', async () => {
    await pool.query(`INSERT INTO loyal_readers (story_id, user_id, rank, chapters, rereads) VALUES ('s1', 'r2', 1, 3, 0)`);
    const first = await say('r1', { body: '  Kapı neden açıldı?  ', quoteText: 'Kapı açıldı.', paragraphKey: 'p4' });
    assert.equal(first.status, 201);
    assert.deepEqual([first.body.message.body, first.body.message.quoteText, first.body.message.mine], ['Kapı neden açıldı?', 'Kapı açıldı.', true]);
    await say('yazar', 'Hoş geldiniz!');
    await say('r2', 'Ben de merak ettim');
    assert.equal((await say('r3', '')).body.error, 'empty_body');
    assert.equal((await say('r3', 'x'.repeat(501))).body.error, 'too_long');
    assert.equal((await say('r3', { body: 'a', paragraphKey: 'bad key' })).body.error, 'bad_paragraph');
    const list = await api.call('GET', room('/messages'), { as: 'r3' });
    assert.deepEqual(list.body.messages.map(m => [m.user.id, m.isAuthor, m.isLoyalReader]),
      [['r1', false, false], ['yazar', true, false], ['r2', false, true]]);
    assert.equal(list.body.messageCount, 3);
    const after = await api.call('GET', room(`/messages?after=${list.body.messages[1].id}`), { as: 'r3' });
    assert.deepEqual(after.body.messages.map(m => m.user.id), ['r2']);
  });

  it('okurlar arası engel listede süzülür', async () => {
    await finish('kaba');
    await finish('hassas');
    await say('kaba', 'kaba mesaj');
    const seen = await api.call('GET', room('/messages'), { as: 'hassas' });
    assert.ok(!seen.body.messages.some(m => m.user.id === 'kaba'));
    assert.ok((await api.call('GET', room('/messages'), { as: 'r9' })).body.messages.some(m => m.user.id === 'kaba'));
  });

  it('kendi mesajını siler (taşınmaz), başkasınınkini silemez; yazar herkesinkini; silinen kimlik bildirilir', async () => {
    const mine = (await say('r4', 'silinecek')).body.message;
    const other = (await say('r5', 'yazar silecek')).body.message;
    assert.equal((await api.call('DELETE', room(`/messages/${mine.id}`), { as: 'r5' })).status, 403);
    assert.equal((await api.call('DELETE', room(`/messages/${mine.id}`), { as: 'r4' })).status, 204);
    assert.equal((await api.call('DELETE', room(`/messages/${other.id}`), { as: 'yazar' })).status, 204);
    assert.equal((await api.call('DELETE', room(`/messages/${mine.id}`), { as: 'r4' })).status, 404);
    const list = await api.call('GET', room(`/messages?after=${other.id}`), { as: 'r3' });
    assert.deepEqual(list.body.removedIds.sort(), [mine.id, other.id].sort());
  });

  it('şikâyet: geçerli neden, kendi mesajı değil, tekrar 200', async () => {
    const target = (await say('r6', 'spam spam')).body.message;
    const report = reason => api.call('POST', room(`/messages/${target.id}/report`), { as: 'r7', body: { reason } });
    assert.equal((await report('nope')).status, 400);
    assert.equal((await report('spam')).status, 201);
    assert.equal((await report('spam')).status, 200);
    assert.equal((await api.call('POST', room(`/messages/${target.id}/report`), { as: 'r6', body: { reason: 'spam' } })).status, 400);
  });

  it('hız sınırı: 3 sn\'de 1 mesaj', async () => {
    assert.equal((await strict.call('POST', room('/messages'), { as: 'r8', body: { body: 'bir' } })).status, 201);
    assert.equal((await strict.call('POST', room('/messages'), { as: 'r8', body: { body: 'iki' } })).status, 429);
  });

  it('bayrak kapalıyken bütün uçlar kapalı, bitişte sıra yok', async () => {
    for (const [method, path] of [['GET', room()], ['GET', room('/messages')], ['POST', room('/messages')], ['GET', room('/summary')]]) {
      const res = await off.call(method, path, { as: 'yazar', body: method === 'POST' ? { body: 'x' } : undefined });
      assert.deepEqual([res.status, res.body.error], [404, 'premiere_disabled'], path);
    }
    assert.equal((await off.call('POST', '/v1/chapters/c3/finish', { as: 'r60', body: { storyId: 's1' } })).body.firstReaderRank, undefined);
  });
});

describe('özet ve kapanış', () => {
  it('özet yalnız yazara; canlı sayılar', async () => {
    assert.equal((await api.call('GET', room('/summary'), { as: 'r1' })).body.error, 'not_author');
    const { body } = await api.call('GET', room('/summary'), { as: 'yazar' });
    assert.equal(body.final, false);
    assert.equal(body.finishedInWindow, 62, '60 okur + kaba + hassas');
    assert.deepEqual([body.reminded, body.remindedCame], [4, 3], 'gec bitirmedi');
    assert.deepEqual(body.topParagraph, { paragraphKey: 'p4', messages: 1 });
    assert.equal(body.firstReaders.count, 50);
    assert.equal(body.firstReaders.users.length, 5);
    assert.ok(body.messages >= 6 && body.chatters >= 5);
  });

  it('süre dolunca kapanır: özet donar, yazara tek bildirim, mesajsız/emülatörsüz Firestore çağrılmaz', async () => {
    await pool.query(`UPDATE premieres SET ends_at = now() - interval '1 second'`);
    assert.equal((await say('r1', 'geç kaldım')).body.error, 'room_closed');
    const before = await api.call('GET', room('/messages'), { as: 'r1' });
    const last = before.body.messages.at(-1).id;
    assert.equal((await api.call('DELETE', room(`/messages/${last}`), { as: 'yazar' })).body.error, 'room_closed');
    sent.length = 0;
    let touched = 0;
    const firestore = () => { touched += 1; throw new Error('emülatör yok'); };
    const counts = await runPremiereMinute({ pool, notifier, firestore, flags: { premiere: true } });
    assert.deepEqual([counts.closed, counts.failed], [1, 1], 'kapandı; taşıma Firestore olmadan başarısız');
    assert.equal(touched, 1);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(sent.map(notice => [notice.id, notice.doc.type]), [['premiereSummary_c3_yazar', 'premiere_summary']]);
    await runPremiereMinute({ pool, notifier, firestore, flags: { premiere: true } });
    assert.equal(sent.length, 1, 'ikinci tur yeniden bildirim yazmaz');
    const { body } = await api.call('GET', room('/summary'), { as: 'yazar' });
    assert.deepEqual([body.final, body.state], [true, 'closed']);
    const view = await api.call('GET', room(), { as: 'r1' });
    assert.deepEqual([view.body.state, view.body.moveNoticeKey, view.body.moved], ['closed', null, false]);
    const health = await api.call('GET', '/health');
    assert.deepEqual(health.body.premieres, { enabled: true, open: 0, stuck: 0 });
  });
});
