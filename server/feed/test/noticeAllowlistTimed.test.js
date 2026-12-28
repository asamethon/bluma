// Bildirim izin listesi, zamana bağlı türler (v4 Faz 4, PR 4.12c): `premiere_started` ve
// `question_received` yalnız listedeki alıcıya yazılır; listede olmayanın dokümanı hiç yazılmaz
// ve liste kalkınca da geriye dönük gitmez (bekletme yok). Soru ve duyurunun kendisi etkilenmez;
// `new_chapter` süzülmez. Liste yokken eski davranış. Uç/iş bağlantısı: publishNow ve
// scheduledPublish testleri (emülatör).
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { allowedRecipient } from '../lib/noticeAllowlist.js';
import { announceScheduledChapter } from '../services/chapterAnnounce.js';
import { seed, setupDb, startApp } from './helpers.js';

let pool;
const sent = [];
const notifier = {
  reportResolved: async () => {},
  readerNotices: async list => { sent.push(...list); },
  questionNotices: async list => { sent.push(...list); },
};
const settle = () => new Promise(resolve => setImmediate(resolve));
const emptyQuery = { where: () => emptyQuery, limit: () => emptyQuery, select: () => emptyQuery,
  get: async () => ({ docs: [] }) };
const noViews = { collection: () => ({ doc: () => ({ collection: () => emptyQuery }) }) };
const ids = () => sent.map(notice => notice.id).sort();

before(async () => {
  pool = await setupDb();
  for (const id of ['yazar', 'ic', 'dis', 'soran']) await seed.user(pool, id);
  for (const id of ['ic', 'dis']) await seed.follow(pool, id, 'yazar');
  for (const id of ['yazar', 'ic', 'dis']) await seed.story(pool, `s-${id}`, id);
});
after(() => pool.end());
beforeEach(() => { sent.length = 0; });

it('allowedRecipient: liste yoksa herkes, varsa yalnız listedeki', () => {
  assert.equal(allowedRecipient(null, 'x'), true);
  assert.equal(allowedRecipient(['a'], 'a'), true);
  assert.equal(allowedRecipient(['a'], 'b'), false);
});

describe('premiere_started + izin listesi', () => {
  const announce = (chapterId, { premiere = true, noticeAllowlist } = {}) => announceScheduledChapter(
    { pool, firestore: noViews, notifier, noticeAllowlist },
    { storyId: 's-yazar', chapterId, authorId: 'yazar', storyTitle: 'Son Tren', chapterNumber: 3, premiere });

  it('listedeki alır, listede olmayana hiç yazılmaz', async () => {
    assert.equal(await announce('c3', { noticeAllowlist: ['ic'] }), 1);
    assert.deepEqual(ids(), ['premiereStarted_c3_ic']);
  });

  it('liste kalkınca geriye dönük gitmez: yalnız yeni duyuru herkese', async () => {
    assert.equal(await announce('c4'), 2);
    assert.deepEqual(ids(), ['premiereStarted_c4_dis', 'premiereStarted_c4_ic']);
    assert.ok(!sent.some(notice => notice.id === 'premiereStarted_c3_dis'));
  });

  it('new_chapter süzülmez (liste olsa da)', async () => {
    assert.equal(await announce('c5', { premiere: false, noticeAllowlist: ['ic'] }), 2);
    assert.deepEqual(ids(), ['newChapter_c5_dis', 'newChapter_c5_ic']);
  });
});

describe('question_received + izin listesi', () => {
  const FLAGS = { feed: true, questions: true };
  const ask = async (api, to, body) => {
    const res = await api.call('POST', `/v1/users/${to}/questions`, { as: 'soran', body: { body } });
    await settle();
    return res;
  };
  const stored = async to => Number((await pool.query(
    'SELECT count(*) AS n FROM questions WHERE recipient_id = $1', [to])).rows[0].n);

  it('listedeki alır; listede olmayanın sorusu yazılır, bildirimi atlanır', async () => {
    const api = await startApp(pool, { notifier, flags: FLAGS, noticeAllowlist: ['ic'] });
    const toListed = await ask(api, 'ic', 'Devamı ne zaman?');
    const toOther = await ask(api, 'dis', 'Nehir neden döndü?');
    await api.close();
    assert.deepEqual([toListed.status, toOther.status], [201, 201]);
    assert.deepEqual(ids(), [`questionReceived_${toListed.body.question.id}_ic`]);
    assert.equal(await stored('dis'), 1, 'soru kutuda');
  });

  it('liste kalkınca geriye dönük gitmez; yeni soru eski davranışla bildirilir', async () => {
    const api = await startApp(pool, { notifier, flags: FLAGS });
    await settle();
    assert.equal(sent.length, 0, 'bekleyen yok');
    const res = await ask(api, 'dis', 'Bir soru daha?');
    await api.close();
    assert.deepEqual(ids(), [`questionReceived_${res.body.question.id}_dis`]);
    assert.equal(await stored('dis'), 2);
  });
});
