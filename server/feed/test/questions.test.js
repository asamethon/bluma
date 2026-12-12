// Yazara Sor (v4 Faz 4, PR 4.10): kutu, ayarlar, soru gönderme, gelen kutusu, yanıt
// (Akış'ta QuestionBlock), sil, şikâyet ve admin listesi, bayrak kapısı. Gizlilik:
// anonim soranın kimliği yazara giden hiçbir yanıtta ve bildirimde yok.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { seed, setupDb, startApp } from './helpers.js';

const notices = [];
const notifier = {
  reportResolved: async () => {}, readerNotices: async () => {},
  questionNotices: async list => { notices.push(...list); },
};
const has = (value, uid) => JSON.stringify(value).includes(uid);
const settle = () => new Promise(resolve => setImmediate(resolve));

describe('Yazara Sor', () => {
  let pool;
  let api;
  let call;
  const ask = (as, to, body, anonymous) => call('POST', `/v1/users/${to}/questions`, { as, body: { body, anonymous } });

  before(async () => {
    pool = await setupDb();
    api = await startApp(pool, { notifier, flags: { feed: true, questions: true } });
    call = api.call;
    for (const id of ['mert', 'ece', 'ali', 'kemal', 'yeni', 'gizli']) await seed.user(pool, id, { displayName: id.toUpperCase() });
    await seed.story(pool, 's1', 'mert');
    await seed.story(pool, 's2', 'gizli');
  });
  after(async () => { await api.close(); await pool.end(); });

  it('bayrak kapalıyken 404 questions_disabled', async () => {
    const off = await startApp(pool, { notifier });
    assert.deepEqual((await off.call('GET', '/v1/users/mert/question-box')).body, { error: 'questions_disabled' });
    assert.equal((await off.call('POST', '/v1/users/mert/questions', { as: 'ece', body: { body: 'Selam?' } })).status, 404);
    await off.close();
  });

  it('kutu: yayında hikâyesi olanda varsayılan açık, anonim kapalı; olmayanda, kendinde kapalı', async () => {
    assert.deepEqual((await call('GET', '/v1/users/mert/question-box')).body,
      { open: true, allowAnonymous: false, followersOnly: false, answered: 0 });
    assert.deepEqual((await call('GET', '/v1/users/yeni/question-box', { as: 'ece' })).body, { open: false });
    assert.deepEqual((await call('GET', '/v1/users/mert/question-box', { as: 'mert' })).body, { open: false });
    assert.deepEqual((await call('GET', '/v1/me/question-settings', { as: 'mert' })).body,
      { enabled: true, allowAnonymous: false, followersOnly: false, isDefault: true });
    assert.equal((await ask('ece', 'yeni', 'Ne zaman yazarsın?')).body.error, 'questions_closed');
  });

  it('adlı soru: 201; yazara bildirimde ad metinde, gönderen kimliği yok', async () => {
    const res = await ask('ece', 'mert', '  Nehir neden geri döndü?  ');
    assert.equal(res.status, 201);
    assert.equal(res.body.question.anonymous, false);
    await settle();
    const notice = notices.at(-1);
    assert.equal(notice.id, `questionReceived_${res.body.question.id}_mert`);
    assert.equal(notice.doc.message, 'ECE sana bir soru sordu.');
    assert.equal(notice.doc.senderId, undefined);
    assert.equal(has(notice, '"ece"'), false, 'kimlik yok (ad metinde büyük harf)');
  });

  it('anonim izni kapalıyken anonim soru reddedilir; açılınca geçer, bildirimde ad da yok', async () => {
    assert.deepEqual((await ask('ali', 'mert', 'Son bölüm gerçek mi?', true)).body, { error: 'anonymous_disabled' });
    const put = await call('PUT', '/v1/me/question-settings', { as: 'mert', body: { allowAnonymous: true } });
    assert.deepEqual(put.body, { enabled: true, allowAnonymous: true, followersOnly: false, isDefault: false });
    const res = await ask('ali', 'mert', 'Son bölüm gerçek mi?', true);
    assert.equal(res.status, 201);
    await settle();
    const notice = notices.at(-1);
    assert.equal(notice.doc.message, 'Biri sana bir soru sordu.');
    assert.equal(has(notice, '"ali"') || has(notice, 'ALI'), false);
  });

  it('gelen kutusu: anonimde "?" (asker null, kimlik yok), adlıda ad; yalnız alıcı', async () => {
    const page = (await call('GET', '/v1/questions/inbox', { as: 'mert' })).body;
    assert.equal(page.pendingCount, 2);
    const [anon, named] = page.items;
    assert.deepEqual([anon.anonymous, anon.asker], [true, null]);
    assert.equal(has(anon, '"ali"'), false);
    assert.equal(named.asker.id, 'ece');
    assert.equal((await call('GET', '/v1/questions/inbox', { as: 'ece' })).body.items.length, 0);
    assert.equal((await call('POST', `/v1/questions/${anon.id}/answer`, { as: 'ece', body: { body: 'x' } })).status, 404);
  });

  it('yanıt: Akış\'ta ve profilde QuestionBlock; soran bildirim alır; anonimde kimlik hiçbir yanıtta yok', async () => {
    const [anon] = (await call('GET', '/v1/questions/inbox', { as: 'mert' })).body.items;
    const res = await call('POST', `/v1/questions/${anon.id}/answer`, { as: 'mert', body: { body: 'Evet, gerçek. #sontren' } });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.post.question, { id: anon.id, body: 'Son bölüm gerçek mi?', anonymous: true, asker: null });
    await settle();
    const notice = notices.at(-1);
    assert.deepEqual([notice.id, notice.doc.userId, notice.doc.type], [`questionAnswered_${anon.id}_ali`, 'ali', 'question_answered']);
    const postId = res.body.post.id;
    const forYou = (await call('GET', '/v1/feed/for-you', { as: 'ece' })).body;
    const profile = (await call('GET', '/v1/users/mert/posts')).body;
    const single = (await call('GET', `/v1/posts/${postId}`, { as: 'mert' })).body;
    for (const view of [forYou, profile, single]) {
      assert.ok(has(view, 'Son bölüm gerçek mi?'));
      assert.equal(has(view, '"ali"'), false, 'soran kimliği sızmaz');
    }
    assert.equal((await call('POST', `/v1/questions/${anon.id}/answer`, { as: 'mert', body: { body: 'tekrar' } })).body.error,
      'already_answered');
    assert.equal((await call('GET', '/v1/users/mert/question-box')).body.answered, 1);
    const answered = (await call('GET', '/v1/questions/inbox?status=answered', { as: 'mert' })).body.items;
    assert.equal(answered[0].answerPostId, postId);
  });

  it('adlı yanıtta soran görünür; yanıt silinince soru da görünmez olur', async () => {
    const [named] = (await call('GET', '/v1/questions/inbox', { as: 'mert' })).body.items;
    const { post } = (await call('POST', `/v1/questions/${named.id}/answer`, { as: 'mert', body: { body: 'Çünkü…' } })).body;
    assert.equal(post.question.asker.id, 'ece');
    assert.equal((await call('DELETE', `/v1/posts/${post.id}`, { as: 'mert' })).status, 204);
    const { rows: [row] } = await pool.query('SELECT status FROM questions WHERE id = $1', [Number(named.id)]);
    assert.equal(row.status, 'deleted');
    assert.equal((await call('GET', '/v1/users/mert/question-box')).body.answered, 1);
  });

  it('kapalı kutu, engel, yalnız takipçiler, kendine soru', async () => {
    await call('PUT', '/v1/me/question-settings', { as: 'mert', body: { enabled: false } });
    assert.deepEqual((await ask('kemal', 'mert', 'Açık mı?')).body, { error: 'questions_closed' });
    assert.deepEqual((await call('GET', '/v1/users/mert/question-box')).body, { open: false });
    await call('PUT', '/v1/me/question-settings', { as: 'mert', body: { enabled: true, followersOnly: true } });
    assert.deepEqual((await ask('kemal', 'mert', 'Takipsiz?')).body, { error: 'followers_only' });
    await seed.follow(pool, 'kemal', 'mert');
    assert.equal((await ask('kemal', 'mert', 'Takipçiyim?')).status, 201);
    await seed.block(pool, 'mert', 'kemal');
    assert.deepEqual((await ask('kemal', 'mert', 'Engelliyim?')).body, { error: 'questions_closed' });
    assert.deepEqual((await call('GET', '/v1/users/mert/question-box', { as: 'kemal' })).body, { open: false });
    assert.equal((await call('GET', '/v1/questions/inbox', { as: 'mert' })).body.items.some(q => q.asker?.id === 'kemal'),
      false, 'engellenen adlı soranın sorusu kutudan düşer');
    await call('PUT', '/v1/me/question-settings', { as: 'mert', body: { followersOnly: false } });
    assert.deepEqual((await ask('mert', 'mert', 'Ben?')).body, { error: 'questions_closed' });
  });

  it('doğrulama ve spam: boş, uzun, bağlantı, aynı soru, alıcıya günde 5', async () => {
    assert.equal((await ask('ece', 'gizli', '   ')).body.error, 'empty_body');
    assert.equal((await ask('ece', 'gizli', 'a'.repeat(301))).body.error, 'too_long');
    assert.equal((await ask('ece', 'gizli', 'ğ'.repeat(300))).status, 201, '300 kod noktası sınır');
    assert.equal((await ask('ece', 'gizli', 'bak https://spam.example')).body.error, 'links_not_allowed');
    assert.equal((await ask('ece', 'gizli', 'Aynı soru')).status, 201);
    assert.equal((await ask('ece', 'gizli', 'Aynı soru')).body.error, 'duplicate_question');
    for (let i = 0; i < 3; i++) assert.equal((await ask('ece', 'gizli', `Soru ${i}`)).status, 201);
    const sixth = await ask('ece', 'gizli', 'Altıncı');
    assert.deepEqual([sixth.status, sixth.body.error], [429, 'rate_limited']);
    assert.equal((await call('POST', '/v1/users/gizli/questions', { body: { body: 'misafir' } })).status, 401);
  });

  it('günde 3 ayrı bildirim; 4. ve sonrası günlük özete yazılır', async () => {
    const day = notices.filter(item => item.doc.userId === 'gizli');
    assert.deepEqual(day.map(item => item.upsert), [false, false, false, true, true]);
    assert.match(day.at(-1).id, /^questions_gizli_\d{4}-\d{2}-\d{2}$/);
    assert.equal(day.at(-1).doc.data.count, 2);
  });

  it('sil: yalnız bekleyen; şikâyet yalnız alıcı; admin listesinde soran görünür, kaldırma', async () => {
    const [first, second] = (await call('GET', '/v1/questions/inbox', { as: 'gizli' })).body.items;
    assert.equal((await call('DELETE', `/v1/questions/${first.id}`, { as: 'ece' })).status, 404);
    assert.equal((await call('DELETE', `/v1/questions/${first.id}`, { as: 'gizli' })).status, 204);
    assert.equal((await call('POST', `/v1/questions/${second.id}/report`, { as: 'ece', body: { reason: 'spam' } })).status, 404);
    assert.equal((await call('POST', `/v1/questions/${second.id}/report`, { as: 'gizli', body: { reason: 'nope' } })).status, 400);
    assert.equal((await call('POST', `/v1/questions/${second.id}/report`, { as: 'gizli', body: { reason: 'harassment' } })).status, 201);
    assert.equal((await call('POST', `/v1/questions/${second.id}/report`, { as: 'gizli', body: { reason: 'harassment' } })).status, 200);
    assert.equal((await call('GET', '/v1/admin/question-reports', { as: 'gizli' })).status, 403);
    const queue = (await call('GET', '/v1/admin/question-reports', { as: 'admin:mod' })).body;
    assert.equal(queue.items.length, 1);
    assert.deepEqual([queue.items[0].question.id, queue.items[0].question.askerId, queue.items[0].reasons],
      [second.id, 'ece', ['harassment']]);
    assert.deepEqual((await call('POST', `/v1/admin/questions/${second.id}/resolve`, { as: 'admin:mod', body: { action: 'remove' } })).body,
      { resolved: 1 });
    const pending = (await call('GET', '/v1/questions/inbox', { as: 'gizli' })).body.items.map(q => q.id);
    assert.equal(pending.includes(second.id), false);
  });

  it('saatlik temizlik: 30 günü dolan yanıtsız soru silinir, silinmişin gövdesi boşalır', async () => {
    const { cleanupQuestions } = await import('../services/questionAdmin.js');
    await pool.query("UPDATE questions SET created_at = now() - interval '31 days' WHERE recipient_id = 'gizli' AND status = 'pending'");
    await pool.query("UPDATE questions SET resolved_at = now() - interval '31 days' WHERE recipient_id = 'gizli' AND status = 'deleted'");
    assert.ok(await cleanupQuestions(pool) > 0);
    const { rows } = await pool.query("SELECT status, body FROM questions WHERE recipient_id = 'gizli'");
    assert.ok(rows.every(row => row.status === 'removed' || (row.status === 'deleted' && row.body === '')));
  });
});
