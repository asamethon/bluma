// Gönderi etkileşim bildirimleri (FEED_NOTICES): yanıt/alıntı/bahsetme anında, beğeni ve
// yeniden paylaşım özet işinde. Kendi gönderisi, engel, susturma, birleştirme, geri alma.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import { runPostNoticesMinute } from '../jobs.js';
import { POST_NOTICE_COPY } from '../lib/postNoticeCopy.js';
import { deliverPostDigests } from '../services/postDigest.js';
import { post, seed, setupDb, startApp } from './helpers.js';

let pool;
let api;
let quiet;
const written = [];
const profiles = new Map();
const failIds = new Set();
const notifier = {
  postNotices: async notices => {
    const ok = notices.filter(item => !failIds.has(item.id));
    written.push(...ok);
    return { created: ok.length, skipped: 0, failed: notices.length - ok.length,
      failedIds: notices.filter(item => failIds.has(item.id)).map(item => item.id) };
  },
  recipientProfiles: async uids => new Map(uids.filter(uid => profiles.has(uid)).map(uid => [uid, profiles.get(uid)])),
};

/** Olay bildirimi yanıttan sonra yazılır (await edilmez): kısa bir an bekle. */
const settle = () => new Promise(resolve => setTimeout(resolve, 150));
const later = minutes => new Date(Date.now() + minutes * 60_000);
const digest = minutes => deliverPostDigests({ pool, notifier }, { now: later(minutes) });

before(async () => {
  pool = await setupDb();
  api = await startApp(pool, { notifier, feedNotices: true });
  quiet = await startApp(pool, { notifier });
  for (const id of ['yazar', 'ali', 'ece', 'mert', 'su', 'gizli']) {
    await seed.user(pool, id, { displayName: id[0].toUpperCase() + id.slice(1), private: id === 'gizli' });
  }
});
after(async () => { await api.close(); await quiet.close(); await pool.end(); });
beforeEach(async () => {
  written.length = 0;
  profiles.clear();
  failIds.clear();
  await pool.query('DELETE FROM blocks; DELETE FROM user_mutes; DELETE FROM follows');
});

describe('yanıt, alıntı, bahsetme', () => {
  it('yanıt yanıtlanan kişiye gider; kimlik, veri ve Türkçe metin', async () => {
    const root = await post(api.call, 'yazar', 'kök');
    const reply = await post(api.call, 'ali', { body: 'yanıt', replyTo: root.id });
    await settle();
    assert.equal(written.length, 1);
    const [notice] = written;
    assert.equal(notice.id, `postReply_${reply.id}_yazar`);
    assert.equal(notice.doc.type, 'post_reply');
    assert.equal(notice.doc.userId, 'yazar');
    assert.equal(notice.doc.senderId, 'ali');
    assert.equal(notice.doc.message, 'Ali gönderine yanıt verdi.');
    assert.deepEqual(notice.doc.data, { postId: reply.id, targetPostId: root.id,
      i18n: { titleKey: 'notifications.postReplyTitle', messageKey: 'notifications.postReplyMessage', params: { name: 'Ali' } } });
    assert.equal(notice.doc.data.route, undefined, 'eski istemci /post rotasına gönderilmez');
  });

  it('kendi gönderisine yanıt ve kendinden bahsetme bildirim üretmez', async () => {
    const root = await post(api.call, 'yazar', 'kök');
    await post(api.call, 'yazar', { body: 'ek @yazar', replyTo: root.id });
    await settle();
    assert.equal(written.length, 0);
  });

  it('3. seviye yanıt: yerleşim üst seviyeye kaysa da bildirim yanıtlanan kişiye', async () => {
    const root = await post(api.call, 'yazar', 'kök');
    const second = await post(api.call, 'ece', { body: 'ikinci', replyTo: root.id });
    const third = await post(api.call, 'mert', { body: 'üçüncü', replyTo: second.id });
    await settle();
    written.length = 0;
    const fourth = await post(api.call, 'ali', { body: 'dördüncü', replyTo: third.id });
    await settle();
    assert.deepEqual(written.map(item => [item.id, item.doc.type]), [[`postReply_${fourth.id}_mert`, 'post_reply']]);
  });

  it('alıntı ve bahsetme; aynı kişi tek bildirim (yanıt > alıntı > bahsetme)', async () => {
    const original = await post(api.call, 'yazar', 'alıntılanacak');
    const quote = await post(api.call, 'ali', { body: 'bak @yazar @ece', quotedPostId: original.id });
    await settle();
    assert.deepEqual(written.map(item => [item.id, item.doc.type]).sort(), [
      [`postMention_${quote.id}_ece`, 'post_mention'],
      [`postQuote_${quote.id}_yazar`, 'post_quote'],
    ]);
    assert.equal(written.find(item => item.doc.type === 'post_quote').doc.data.targetPostId, original.id);
  });

  it('engel (iki yön), susturma, silinmiş hesap ve görülemeyen gizli hesap: yazılmaz', async () => {
    const root = await post(api.call, 'yazar', 'kök');
    await seed.block(pool, 'yazar', 'ali');
    await post(api.call, 'ali', { body: 'engellenen bahsediyor @yazar' });
    await seed.block(pool, 'su', 'yazar');
    await post(api.call, 'yazar', { body: 'engelleyenden bahset @su' });
    await pool.query("INSERT INTO user_mutes (user_id, muted_id) VALUES ('yazar', 'mert')");
    await post(api.call, 'mert', { body: 'sessizdeki', replyTo: root.id });
    await post(api.call, 'gizli', { body: 'gizliden @ece' });
    await pool.query("DELETE FROM users WHERE id = 'mert'");
    await post(api.call, 'ece', { body: 'silinmiş @mert' });
    await seed.user(pool, 'mert', { displayName: 'Mert' });
    await settle();
    assert.deepEqual(written, []);
  });

  it('gizli hesabı takip eden bahsedilen kişi bildirim alır', async () => {
    await seed.follow(pool, 'ece', 'gizli');
    await post(api.call, 'gizli', { body: 'gizliden @ece' });
    await settle();
    assert.deepEqual(written.map(item => item.doc.userId), ['ece']);
  });

  it('alıcının dili ve kapalı tercihi: İngilizce metin, push gitmez ama listeye yazılır', async () => {
    profiles.set('yazar', { language: 'en', settings: { commentNotifications: false } });
    profiles.set('ece', { language: 'pt-PT', settings: { commentNotifications: false } });
    const root = await post(api.call, 'yazar', 'kök');
    await post(api.call, 'ali', { body: 'yanıt @ece', replyTo: root.id });
    await settle();
    const reply = written.find(item => item.doc.userId === 'yazar');
    assert.equal(reply.doc.title, 'New reply');
    assert.equal(reply.doc.message, 'Ali replied to your post.');
    assert.equal(reply.doc.pushSent, true);
    const mention = written.find(item => item.doc.userId === 'ece');
    assert.equal(mention.doc.message, 'Ali mencionou-te numa publicação.', 'pt-PT → pt');
    assert.equal(mention.doc.pushSent, undefined, 'bahsetme tercihi açık');
  });

  it('FEED_NOTICES kapalıyken hiçbir şey yazılmaz', async () => {
    const root = await post(quiet.call, 'yazar', 'kök');
    await post(quiet.call, 'ali', { body: 'yanıt @ece', replyTo: root.id });
    await settle();
    assert.equal(written.length, 0);
    assert.equal(await runPostNoticesMinute({ pool, notifier, feedNotices: false }), null);
  });
});

describe('beğeni ve yeniden paylaşım özeti', () => {
  const like = (who, id, on = true) => api.call(on ? 'POST' : 'DELETE', `/v1/posts/${id}/like`, { as: who });

  it('bekleme dolmadan yazılmaz; sonra "X ve Y"; kendi beğenisi sayılmaz', async () => {
    const target = await post(api.call, 'yazar', 'beğenilecek');
    await like('yazar', target.id);
    await like('ali', target.id);
    await like('ece', target.id);
    assert.deepEqual(await digest(0), { likes: 0, reposts: 0, failed: 0 }, '60 sn dolmadı');
    assert.deepEqual(await digest(2), { likes: 1, reposts: 0, failed: 0 });
    assert.equal(written.length, 1);
    const [notice] = written;
    assert.equal(notice.id, `postLikes_${target.id}_yazar_1`);
    assert.equal(notice.doc.type, 'post_like');
    assert.equal(notice.doc.message, 'Ece ve Ali gönderini beğendi.');
    assert.equal(notice.doc.senderId, 'ece', 'gönderen en yeni beğenen');
    assert.equal(notice.doc.data.count, 2);
  });

  it('geri alınan beğeni hiç yazılmaz', async () => {
    const target = await post(api.call, 'yazar', 'geri alınacak');
    await like('ali', target.id);
    await like('ali', target.id, false);
    assert.deepEqual(await digest(2), { likes: 0, reposts: 0, failed: 0 });
    assert.equal(written.length, 0);
  });

  it('soğuma: 30 dk içindekiler tek "X ve N kişi daha" olur', async () => {
    const target = await post(api.call, 'yazar', 'popüler');
    await like('ali', target.id);
    await digest(2);
    assert.equal(written.at(-1).doc.message, 'Ali gönderini beğendi.');
    for (const who of ['ece', 'mert', 'su']) await like(who, target.id);
    await pool.query('UPDATE post_likes SET created_at = $2 WHERE post_id = $1 AND user_id <> $3',
      [Number(target.id), later(3), 'ali']);
    assert.equal((await digest(10)).likes, 0, 'soğuma sürüyor');
    assert.equal((await digest(33)).likes, 1);
    const last = written.at(-1);
    assert.equal(last.id, `postLikes_${target.id}_yazar_2`);
    assert.equal(last.doc.data.count, 3);
    assert.match(last.doc.message, /ve 2 kişi daha gönderini beğendi\.$/);
    assert.equal((await digest(70)).likes, 0, 'yeni beğeni yok');
  });

  it('engellenen ve sessize alınan beğenen özete girmez; yazım başarısızsa durum ilerlemez', async () => {
    const target = await post(api.call, 'yazar', 'süzgeç');
    await like('ali', target.id);
    await like('ece', target.id);
    await like('mert', target.id);
    await seed.block(pool, 'ali', 'yazar');
    await pool.query("INSERT INTO user_mutes (user_id, muted_id) VALUES ('yazar', 'ece')");
    failIds.add(`postLikes_${target.id}_yazar_1`);
    assert.deepEqual(await digest(2), { likes: 0, reposts: 0, failed: 1 });
    failIds.clear();
    assert.equal((await digest(3)).likes, 1, 'sonraki tur aynı kimliği yeniden dener');
    assert.equal(written.at(-1).doc.message, 'Mert gönderini beğendi.');
  });

  it('yeniden paylaşım özeti ve yalnız son 15 dk taranır', async () => {
    const target = await post(api.call, 'yazar', 'paylaşılacak');
    await api.call('POST', `/v1/posts/${target.id}/repost`, { as: 'su' });
    await api.call('POST', `/v1/posts/${target.id}/repost`, { as: 'ali' });
    await pool.query("UPDATE reposts SET created_at = now() - interval '1 hour' WHERE user_id = 'ali'");
    assert.deepEqual(await digest(2), { likes: 0, reposts: 1, failed: 0 });
    assert.equal(written.at(-1).doc.type, 'post_repost');
    assert.equal(written.at(-1).doc.message, 'Su gönderini yeniden paylaştı.');
  });
});

describe('metin kataloğu', () => {
  it('11 dilde aynı anahtarlar; istemci çevirileriyle birebir', () => {
    const languages = ['tr', 'en', 'de', 'es', 'pt', 'pt-BR', 'ar', 'id', 'ja', 'ko', 'zh'];
    assert.deepEqual(Object.keys(POST_NOTICE_COPY).sort(), [...languages].sort());
    const keys = Object.keys(POST_NOTICE_COPY.tr).sort();
    for (const language of languages) {
      assert.deepEqual(Object.keys(POST_NOTICE_COPY[language]).sort(), keys, language);
      const file = new URL(`../../../i18n/locales/${language}.json`, import.meta.url);
      if (!existsSync(file)) continue; // yalnız sunucu kopyası (VPS): karşılaştırma repoda
      const client = JSON.parse(readFileSync(file, 'utf8')).notifications;
      // İstemci PR'ı ayrı: anahtar istemcide varsa birebir aynı olmalı (varlığını istemci testi denetler).
      for (const key of keys.filter(name => name in client)) {
        assert.equal(client[key], POST_NOTICE_COPY[language][key], `${language}.${key}`);
      }
    }
  });
});
