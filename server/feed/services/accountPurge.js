// Hesap silme: kullanıcının Akış'taki (Postgres) bütün izleri.
//
// Firestore tarafını push-worker (deleteAccount.js) ya da eski istemci siler;
// users/{uid} dokümanı en son gider. Sync o silmeyi görünce burayı çağırır
// (sync/index.js); kaçırılmış silmeler için elle: purge-user.js.
//
// Postgres'te kalanlar ve yapılan:
//   ayna       users, follows ve blocks (iki yön), pano, hikâyeler  → silinir
//   gönderiler yanıtı/alıntısı olmayanlar silinir; olanlar iz kalır (deleted_at,
//              metin, medya, şarkı, alıntı, anket seçenekleri, etiketler boşaltılır)
//   etkileşim  beğeni, yeniden paylaşım, anket oyu → silinir, sayaçlar düşer
//   okuyucu    bölüm anketi oyları, kendi anketleri, Haber ver/Hatırlat, şu an okuyor
//   yazar (F4) bölüm bitişleri (karar §12-5), hikâye susturmaları, Sadık Okur sırası ve
//              rozetleri; kendi hikâyelerinin ek aynası (chapter_extras_mirror)
//   prömiyer   sohbet mesajları (taşınmamışsa; taşınanlar Firestore yorumu olarak yorum silme
//              yolundan geçer), İlk okurlar sırası, Hatırlat kopyası, yaptığı şikâyetler;
//              yazarsa odaları (mesajlar, sıra, şikâyetler CASCADE)
//   Yazara Sor (PR 4.10) alıcıysa: bütün soruları (şikâyetleri CASCADE), ayarı; yanıt gönderileri
//              yukarıdaki gönderi yolundan geçer. Soransa: yanıtlanmamış soruları silinir,
//              yanıtlanmışlarda kimliği düşer (asker_id NULL, anonim) ki yazarın yanıtı kalsın;
//              yaptığı soru şikâyetleri
//   dönüm n.   (PR 4.12) kendisine ait eşik kayıtları (milestones_reached: takipçi ve hikâyeleri)
//   diğer      sessize almalar (iki yön), etiket susturmaları, şikâyetler
//              (yaptığı, hakkındaki ve gönderilerine ait)
//
// İdempotent: ikinci çağrı hiçbir şey bulmaz. Tek transaction.
import { withTransaction } from '../db.js';
import { retract } from './engagement.js';

const one = (tx, sql, uid) => tx.query(sql, [uid]).then(result => result.rowCount);

/** Beğeni/yeniden paylaşım: satırı sil, gönderinin sayacını düşür. */
async function dropEngagement(tx, uid, table, counter) {
  const { rows } = await tx.query(`DELETE FROM ${table} WHERE user_id = $1 RETURNING post_id`, [uid]);
  if (rows.length) {
    await tx.query(`UPDATE posts SET ${counter} = greatest(${counter} - 1, 0) WHERE id = ANY ($1)`,
      [rows.map(row => row.post_id)]);
  }
  return rows.length;
}

async function dropPollVotes(tx, uid) {
  const { rows } = await tx.query('DELETE FROM poll_votes WHERE user_id = $1 RETURNING post_id, idx', [uid]);
  for (const { post_id: postId, idx } of rows) {
    await tx.query('UPDATE poll_options SET votes_count = greatest(votes_count - 1, 0) WHERE post_id = $1 AND idx = $2',
      [postId, idx]);
  }
  return rows.length;
}

/** Kullanıcının gönderileri: önce akıştan çıkar (sayaçlar), sonra içeriği boşalt, sonra sil. */
async function dropPosts(tx, uid) {
  const { rows: live } = await tx.query(
    'SELECT id FROM posts WHERE author_id = $1 AND deleted_at IS NULL AND hidden_at IS NULL ORDER BY depth DESC', [uid]);
  for (const { id } of live) await retract(tx, id, 'deleted_at');

  const { rows } = await tx.query('SELECT id FROM posts WHERE author_id = $1', [uid]);
  const ids = rows.map(row => row.id);
  if (!ids.length) return { removed: 0, tombstones: 0 };

  // Başkalarının bu gönderilerdeki etkileşimi ve gönderilere ait şikâyetler.
  for (const table of ['post_likes', 'reposts', 'poll_votes', 'poll_options', 'post_tags', 'reports']) {
    await tx.query(`DELETE FROM ${table} WHERE post_id = ANY ($1)`, [ids]);
  }
  await tx.query(
    `UPDATE posts SET body = '', media_kind = NULL, media = NULL, quote_text = NULL, song = NULL,
            mentions = '{}', tags = '{}', is_spoiler = false, is_theory = false,
            link_story_id = NULL, link_chapter_id = NULL,
            likes_count = 0, reposts_count = 0, deleted_at = COALESCE(deleted_at, now())
      WHERE id = ANY ($1)`, [ids]);

  // Başka gönderinin bağlı olmadığı satırlar tamamen gider. Kendi yanıt zinciri
  // aşağıdan yukarı çözülür: her turda yaprakları siler.
  let removed = 0;
  for (;;) {
    const { rowCount } = await tx.query(
      `DELETE FROM posts p WHERE p.author_id = $1 AND NOT EXISTS (
         SELECT 1 FROM posts c WHERE c.parent_id = p.id OR c.root_id = p.id OR c.quoted_post_id = p.id)`, [uid]);
    if (!rowCount) break;
    removed += rowCount;
  }
  return { removed, tombstones: ids.length - removed };
}

/** Yazara Sor izleri. dropPosts'tan sonra: alıcının yanıt gönderileri o yoldan geçti. */
async function dropQuestions(tx, uid) {
  // Silinemeyen (iz kalan) yanıt gönderisi soruyu tutmasın.
  await tx.query('UPDATE posts SET question_id = NULL WHERE question_id IN (SELECT id FROM questions WHERE recipient_id = $1)',
    [uid]);
  return {
    questionReports: await one(tx, 'DELETE FROM question_reports WHERE reporter_id = $1', uid),
    questionsReceived: await one(tx, 'DELETE FROM questions WHERE recipient_id = $1', uid),
    questionsAsked: await one(tx, "DELETE FROM questions WHERE asker_id = $1 AND status <> 'answered'", uid),
    questionsAnonymized: await one(tx, 'UPDATE questions SET asker_id = NULL, anonymous = true WHERE asker_id = $1', uid),
    questionSettings: await one(tx, 'DELETE FROM question_settings WHERE user_id = $1', uid),
  };
}

/**
 * @returns {Promise<Record<string, number>>} tablo başına silinen/boşaltılan satır
 */
export async function purgeUser(pool, uid) {
  if (typeof uid !== 'string' || !uid) throw new Error('uid gerekli');
  return withTransaction(pool, async tx => {
    const counts = {};
    counts.likes = await dropEngagement(tx, uid, 'post_likes', 'likes_count');
    counts.reposts = await dropEngagement(tx, uid, 'reposts', 'reposts_count');
    counts.pollVotes = await dropPollVotes(tx, uid);
    counts.reports = await one(tx, 'DELETE FROM reports WHERE reporter_id = $1 OR target_id = $1', uid);
    Object.assign(counts, await dropPosts(tx, uid));

    counts.chapterPollVotes = await one(tx, 'DELETE FROM chapter_poll_votes WHERE user_id = $1', uid);
    counts.chapterPolls = await one(tx, 'DELETE FROM chapter_polls WHERE author_id = $1', uid);
    counts.watchers = await one(tx, 'DELETE FROM chapter_watchers WHERE user_id = $1', uid);
    counts.presence = await one(tx, 'DELETE FROM presence WHERE user_id = $1', uid);
    counts.userMutes = await one(tx, 'DELETE FROM user_mutes WHERE user_id = $1 OR muted_id = $1', uid);
    counts.tagMutes = await one(tx, 'DELETE FROM tag_mutes WHERE user_id = $1', uid);
    counts.chapterFinishes = await one(tx, 'DELETE FROM chapter_finishes WHERE user_id = $1', uid);
    counts.storyMutes = await one(tx, 'DELETE FROM story_mutes WHERE user_id = $1', uid);
    counts.loyalReaders = await one(tx, 'DELETE FROM loyal_readers WHERE user_id = $1', uid);
    counts.readerBadges = await one(tx, 'DELETE FROM reader_badges WHERE user_id = $1', uid);
    counts.premiereReports = await one(tx, 'DELETE FROM premiere_reports WHERE reporter_id = $1', uid);
    counts.premiereMessages = await one(tx, 'DELETE FROM premiere_messages WHERE user_id = $1', uid);
    counts.premiereFirstReaders = await one(tx, 'DELETE FROM premiere_first_readers WHERE user_id = $1', uid);
    counts.premiereReminded = await one(tx, 'DELETE FROM premiere_reminded WHERE user_id = $1', uid);
    counts.premieres = await one(tx, 'DELETE FROM premieres WHERE author_id = $1', uid);
    Object.assign(counts, await dropQuestions(tx, uid));
    counts.milestones = await one(tx,
      `DELETE FROM milestones_reached WHERE user_id = $1 OR subject_id = $1
          OR story_id IN (SELECT id FROM stories WHERE author_id = $1)`, uid);
    counts.chapterExtras = await one(tx,
      'DELETE FROM chapter_extras_mirror WHERE story_id IN (SELECT id FROM stories WHERE author_id = $1)', uid);

    // Ayna: sync de siler, ama kaçırdıysa (kopukluk, eski kayıt) burada kapanır.
    counts.follows = await one(tx, 'DELETE FROM follows WHERE follower_id = $1 OR followee_id = $1', uid);
    counts.blocks = await one(tx, 'DELETE FROM blocks WHERE blocker_id = $1 OR blocked_id = $1', uid);
    counts.boards = await one(tx, 'DELETE FROM conversations WHERE author_id = $1 OR board_owner_id = $1', uid);
    counts.stories = await one(tx, 'DELETE FROM stories WHERE author_id = $1', uid);
    counts.users = await one(tx, 'DELETE FROM users WHERE id = $1', uid);
    return counts;
  });
}

const TRACE_TABLES = [
  ['posts', 'author_id'], ['post_likes', 'user_id'], ['reposts', 'user_id'], ['poll_votes', 'user_id'],
  ['chapter_poll_votes', 'user_id'], ['chapter_polls', 'author_id'], ['chapter_watchers', 'user_id'],
  ['presence', 'user_id'], ['user_mutes', 'user_id'], ['tag_mutes', 'user_id'], ['reports', 'reporter_id'],
  ['chapter_finishes', 'user_id'], ['story_mutes', 'user_id'], ['loyal_readers', 'user_id'], ['reader_badges', 'user_id'],
  ['premiere_messages', 'user_id'], ['premiere_first_readers', 'user_id'], ['premiere_reminded', 'user_id'],
  ['premiere_reports', 'reporter_id'], ['premieres', 'author_id'],
  ['questions', 'recipient_id'], ['questions', 'asker_id'], ['question_settings', 'user_id'],
  ['question_reports', 'reporter_id'], ['milestones_reached', 'user_id'],
];

/**
 * users aynasında olmayan ama Akış tablolarında izi kalan kimlikler (silmesi
 * kaçırılmış hesaplar). Yalnız sync sağlıklıyken anlamlı: ayna eksikse herkes
 * "yetim" görünür; purge-user.js bu yüzden önce sayıyı gösterir.
 * Silinmiş gönderi izi (deleted_at + boş gövde) tek başına yetim sayılmaz.
 */
export async function findOrphans(pool) {
  const parts = TRACE_TABLES.map(([table, column]) => (table === 'posts'
    ? `SELECT author_id AS id FROM posts WHERE NOT (deleted_at IS NOT NULL AND body = '' AND media IS NULL)`
    : `SELECT ${column} AS id FROM ${table}`));
  const { rows } = await pool.query(
    `SELECT DISTINCT t.id FROM (${parts.join(' UNION ')}) t
      WHERE t.id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = t.id) ORDER BY t.id`);
  return rows.map(row => row.id);
}
