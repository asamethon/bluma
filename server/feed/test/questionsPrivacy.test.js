// Yazara Sor gizliliği: bildirim dokümanları (saf + Firestore emülatörü), hesap silme.
// Emülatör bölümü FIRESTORE_EMULATOR_HOST yoksa atlanır (README "Testler").
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { questionAnsweredNotice, questionReceivedNotice } from '../lib/questionNotices.js';
import { findOrphans, purgeUser } from '../services/accountPurge.js';
import { seed, setupDb } from './helpers.js';

const HOST = process.env.FIRESTORE_EMULATOR_HOST;

describe('bildirim dokümanları (saf)', () => {
  it('anonim ve adlı soru tek tip; gönderen kimliği yok, adlıda yalnız ad', () => {
    const anon = questionReceivedNotice({ questionId: 7, recipientId: 'uidMert', askerName: null, nthToday: 1, day: '2026-12-13' });
    const named = questionReceivedNotice({ questionId: 8, recipientId: 'uidMert', askerName: 'Ece', nthToday: 2, day: '2026-12-13' });
    assert.deepEqual(Object.keys(anon.doc).sort(), Object.keys(named.doc).sort());
    assert.equal('senderId' in anon.doc, false);
    assert.deepEqual(anon.doc.data.i18n.params, {});
    assert.deepEqual(named.doc.data.i18n.params, { name: 'Ece' });
    assert.equal(anon.id, 'questionReceived_7_uidMert');
  });
  it('4. soru günlük özete', () => {
    const digest = questionReceivedNotice({ questionId: 9, recipientId: 'uidMert', nthToday: 5, day: '2026-12-13' });
    assert.deepEqual([digest.id, digest.upsert, digest.doc.data.count], ['questions_uidMert_2026-12-13', true, 2]);
    assert.equal(JSON.stringify(digest).includes('"9"'), false, 'özette soru kimliği de yok');
  });
  it('yanıt bildirimi sorana', () => {
    const notice = questionAnsweredNotice({ questionId: 7, askerId: 'uidEce', authorId: 'uidMert', authorName: 'Mert', postId: 42 });
    assert.deepEqual([notice.id, notice.doc.userId, notice.doc.data.postId], ['questionAnswered_7_uidEce', 'uidEce', '42']);
  });
});

describe('hesap silme: Yazara Sor', () => {
  let pool;
  const insert = (recipient, asker, status, anonymous = false) => pool.query(
    `INSERT INTO questions (recipient_id, asker_id, anonymous, body, status) VALUES ($1, $2, $3, 'soru', $4) RETURNING id`,
    [recipient, asker, anonymous, status]).then(result => result.rows[0].id);

  before(async () => {
    pool = await setupDb();
    for (const id of ['mert', 'ece', 'ali']) await seed.user(pool, id);
  });
  after(() => pool.end());

  it('soran silinince: yanıtsızlar gider, yanıtlanan anonim kalır (yazarın yanıtı yaşar)', async () => {
    const pending = await insert('mert', 'ece', 'pending');
    const answered = await insert('mert', 'ece', 'answered');
    const { rows: [post] } = await pool.query(
      "INSERT INTO posts (author_id, body, question_id) VALUES ('mert', 'yanıt', $1) RETURNING id", [answered]);
    await pool.query('UPDATE questions SET answer_post_id = $1 WHERE id = $2', [post.id, answered]);
    await pool.query("INSERT INTO question_reports (question_id, reporter_id, reason) VALUES ($1, 'mert', 'spam')", [pending]);
    await pool.query('DELETE FROM users WHERE id = $1', ['ece']);
    const counts = await purgeUser(pool, 'ece');
    assert.deepEqual([counts.questionsAsked, counts.questionsAnonymized], [1, 1]);
    const { rows } = await pool.query('SELECT id, asker_id, anonymous FROM questions');
    assert.deepEqual(rows, [{ id: answered, asker_id: null, anonymous: true }]);
    assert.deepEqual(await findOrphans(pool), [], 'NULL soran yetim sayılmaz');
  });

  it('alıcı silinince: soruları, şikâyetleri, ayarı ve yanıt gönderisi gider; iz kalmaz', async () => {
    const q = await insert('ali', 'mert', 'pending');
    await pool.query("INSERT INTO question_reports (question_id, reporter_id, reason) VALUES ($1, 'ali', 'spam')", [q]);
    await pool.query("INSERT INTO question_settings (user_id, enabled) VALUES ('ali', true)");
    const answered = await insert('ali', 'mert', 'answered');
    const { rows: [post] } = await pool.query(
      "INSERT INTO posts (author_id, body, question_id) VALUES ('ali', 'yanıt', $1) RETURNING id", [answered]);
    await pool.query('UPDATE questions SET answer_post_id = $1 WHERE id = $2', [post.id, answered]);
    // Yanıta başkasının yanıtı: gönderi iz olarak kalır, soru bağı kopar.
    await pool.query("INSERT INTO posts (author_id, body, parent_id, root_id, depth) VALUES ('mert', 'harika', $1, $1, 1)", [post.id]);
    await pool.query("DELETE FROM users WHERE id = 'ali'");
    const counts = await purgeUser(pool, 'ali');
    assert.deepEqual([counts.questionsReceived, counts.questionReports, counts.questionSettings], [2, 1, 1]);
    const { rows: [left] } = await pool.query('SELECT question_id, deleted_at IS NOT NULL AS gone FROM posts WHERE id = $1', [post.id]);
    assert.deepEqual(left, { question_id: null, gone: true });
    assert.deepEqual(await purgeUser(pool, 'ali').then(c => c.questionsReceived), 0, 'idempotent');
  });
});

describe('Firestore emülatörü: yazara giden bildirimde gönderen yok', { skip: !HOST && 'FIRESTORE_EMULATOR_HOST yok' }, () => {
  it('tekil bir kez, özet üstüne yazılır; dokümanlarda soran kimliği yok', async () => {
    const { adminFirestore, firestoreNotifier } = await import('../lib/firestoreNotifier.js');
    const col = adminFirestore().collection('notifications');
    const anon = questionReceivedNotice({ questionId: 501, recipientId: 'uidMert', askerName: null, nthToday: 1 });
    const named = questionReceivedNotice({ questionId: 502, recipientId: 'uidMert', askerName: 'Ece', nthToday: 2 });
    const digest = n => questionReceivedNotice({ questionId: 500 + n, recipientId: 'uidMert', nthToday: n });
    assert.deepEqual(await firestoreNotifier.questionNotices([anon, named, digest(4)]), { created: 2, skipped: 0, failed: 0 });
    assert.equal((await firestoreNotifier.questionNotices([anon])).skipped, 1, 'ikinci kez yazılmaz');
    await firestoreNotifier.questionNotices([digest(6)]);
    for (const id of [anon.id, named.id]) {
      const data = (await col.doc(id).get()).data();
      assert.equal('senderId' in data, false);
      assert.equal(JSON.stringify(data).includes('uidEce'), false);
    }
    const summary = (await col.doc(digest(6).id).get()).data();
    assert.deepEqual([summary.data.count, summary.isRead], [3, false]);
  });
});
