// Beğeni, yeniden paylaşım, anket oyu, silme ve yanıt izni. Hepsi idempotent:
// sayaç yalnız gerçekten eklenen/silinen satırda değişir (istemci optimistic).
import { withTransaction } from '../db.js';
import { engagerCount, visible } from '../lib/visibility.js';
import { HttpError } from './createPost.js';

/** İzleyicinin görebildiği canlı gönderi; yoksa 404. */
async function assertVisible(db, id, viewer) {
  const { rows } = await db.query(
    `SELECT p.id, p.author_id, p.poll_ends_at FROM posts p LEFT JOIN users u ON u.id = p.author_id
      WHERE p.id = $1 AND ${visible('p', 'u', '$2')}`, [id, viewer]);
  if (!rows[0]) throw new HttpError(404, 'post_not_found');
  return rows[0];
}

const TABLES = {
  like: { table: 'post_likes', counter: 'likes_count' },
  repost: { table: 'reposts', counter: 'reposts_count' },
};

/** kind: 'like' | 'repost'; on: ekle/kaldır. Dönen: { active, count }. */
export async function toggle(pool, viewer, id, kind, on) {
  const { table, counter } = TABLES[kind];
  return withTransaction(pool, async tx => {
    const post = await assertVisible(tx, id, viewer);
    const { rowCount } = on
      ? await tx.query(`INSERT INTO ${table} (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [id, viewer])
      : await tx.query(`DELETE FROM ${table} WHERE post_id = $1 AND user_id = $2`, [id, viewer]);
    const delta = rowCount ? (on ? 1 : -1) : 0;
    const { rows: [row] } = await tx.query(
      `UPDATE posts SET ${counter} = greatest(${counter} + $2, 0) WHERE id = $1 RETURNING ${counter} AS count`,
      [id, delta]);
    if (post.author_id !== viewer) return { active: on, count: row.count };
    // Yazarın kendi gönderisi: sayı, beğenenler listesiyle aynı süzgeçten (lib/hydrate.js).
    const { rows: [own] } = await tx.query(`SELECT ${engagerCount(table, 'p', '$2')} AS count FROM posts p WHERE p.id = $1`,
      [id, viewer]);
    return { active: on, count: own.count };
  });
}

/** Anket oyu: kişi başına bir kez, değiştirilemez. */
export async function vote(pool, viewer, id, option) {
  return withTransaction(pool, async tx => {
    const post = await assertVisible(tx, id, viewer);
    if (!post.poll_ends_at) throw new HttpError(422, 'not_a_poll');
    if (post.poll_ends_at.getTime() <= Date.now()) throw new HttpError(409, 'poll_closed');
    const { rowCount: exists } = await tx.query('SELECT 1 FROM poll_options WHERE post_id = $1 AND idx = $2', [id, option]);
    if (!exists) throw new HttpError(400, 'bad_option');
    const { rowCount } = await tx.query(
      'INSERT INTO poll_votes (post_id, user_id, idx) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [id, viewer, option]);
    if (!rowCount) throw new HttpError(409, 'already_voted');
    await tx.query('UPDATE poll_options SET votes_count = votes_count + 1 WHERE post_id = $1 AND idx = $2', [id, option]);
    const { rows } = await tx.query(
      'SELECT label, votes_count AS votes FROM poll_options WHERE post_id = $1 ORDER BY idx', [id]);
    return { options: rows, totalVotes: rows.reduce((sum, row) => sum + row.votes, 0), myVote: option };
  });
}

/**
 * Gönderiyi akıştan çıkarır: silme (yazar) ya da moderasyon (admin).
 * Yanıtsa üst ve kökün yanıt sayısı, alıntıysa alıntılananın sayacı düşer.
 */
export async function retract(tx, id, column) {
  const { rows: [post] } = await tx.query(
    `UPDATE posts SET ${column} = now() WHERE id = $1 AND deleted_at IS NULL AND hidden_at IS NULL
     RETURNING parent_id, root_id, quoted_post_id`, [id]);
  if (!post) return false;
  const ancestors = [...new Set([post.parent_id, post.root_id].filter(Boolean))];
  if (ancestors.length) {
    await tx.query('UPDATE posts SET replies_count = greatest(replies_count - 1, 0) WHERE id = ANY ($1)', [ancestors]);
  }
  if (post.quoted_post_id) {
    await tx.query('UPDATE posts SET quotes_count = greatest(quotes_count - 1, 0) WHERE id = $1', [post.quoted_post_id]);
  }
  // Yazara Sor: yanıt silinince soru da görünmez olur (plan §5); moderasyonda `removed`.
  await tx.query(
    "UPDATE questions SET status = $2, resolved_at = now() WHERE answer_post_id = $1 AND status = 'answered'",
    [id, column === 'hidden_at' ? 'removed' : 'deleted']);
  return true;
}

/** Yalnız yazar siler; olay kartını da (yazarın adına üretildiği için) silebilir. */
export async function deletePost(pool, viewer, id) {
  return withTransaction(pool, async tx => {
    const { rows } = await tx.query('SELECT author_id FROM posts WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id]);
    if (!rows[0]) throw new HttpError(404, 'post_not_found');
    if (rows[0].author_id !== viewer) throw new HttpError(403, 'not_owner');
    await retract(tx, id, 'deleted_at');
  });
}

/** Kendi kök gönderinin yanıt izni ("Yanıtları kimler yazabilir"). */
export async function setReplyPolicy(pool, viewer, id, policy) {
  const { rowCount } = await pool.query(
    `UPDATE posts SET reply_policy = $3
      WHERE id = $1 AND author_id = $2 AND depth = 0 AND deleted_at IS NULL AND hidden_at IS NULL`,
    [id, viewer, policy]);
  if (!rowCount) throw new HttpError(404, 'post_not_found');
}
