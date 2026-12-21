// Beğenenler ve yeniden paylaşanlar listesi (FEED_NOTICES PR'ı; docs/AKIS-API.md "Gönderi").
// Yalnız gönderinin yazarı görür; başkasına 403. En yeni önce, imleçli.
// Süzgeç (sayılarla aynı, lib/visibility.js engagerCount): aynada olmayan (silinmiş) hesap ve
// iki yönlü engel listede yok. Sessize alınan kişi listede kalır (yazar kimin beğendiğini görür).
import { BadRequest, decodeCursor, encodeCursor } from '../lib/cursor.js';
import { engagerCount, notBlocked } from '../lib/visibility.js';
import { userRef } from '../lib/serialize.js';
import { HttpError } from './createPost.js';

export const ENGAGER_TABLES = { likes: 'post_likes', reposts: 'reposts' };

/** Yazar kendi gönderisinin listesini okur; silinmiş/kaldırılmış gönderi 404. */
async function ownPost(db, viewer, postId) {
  const { rows: [post] } = await db.query(
    'SELECT author_id FROM posts WHERE id = $1 AND deleted_at IS NULL AND hidden_at IS NULL', [postId]);
  if (!post) throw new HttpError(404, 'post_not_found');
  if (post.author_id !== viewer) throw new HttpError(403, 'forbidden');
}

/** kind: likes | reposts. Dönen: { items: [{ user, at, isFollowing }], nextCursor, total }. */
export async function listEngagers(db, viewer, postId, kind, { cursor: raw, limit }) {
  const table = ENGAGER_TABLES[kind];
  await ownPost(db, viewer, postId);
  // İmleç zamanı Postgres metni: mikro saniye korunur (ISO'ya çevirmek aynı ms'dekileri atlatırdı).
  const cursor = decodeCursor(raw, { t: 'string', u: 'string' });
  if (cursor && !/^\d{4}-\d{2}-\d{2} [\d:.]+[+-]\d{2}(:\d{2})?$/.test(cursor.t)) throw new BadRequest('bad_cursor');
  const { rows } = await db.query(
    `SELECT e.user_id, e.created_at, e.created_at::text AS at_key, u.username, u.display_name, u.profile_image,
            EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $2 AND f.followee_id = e.user_id) AS following
       FROM ${table} e JOIN users u ON u.id = e.user_id
      WHERE e.post_id = $1 AND ${notBlocked('e.user_id', '$2')}
        AND ($3::timestamptz IS NULL OR (e.created_at, e.user_id) < ($3::timestamptz, $4::text))
      ORDER BY e.created_at DESC, e.user_id DESC LIMIT $5`,
    [postId, viewer, cursor?.t ?? null, cursor?.u ?? null, limit + 1]);
  const { rows: [{ total }] } = await db.query(
    `SELECT ${engagerCount(table, 'p', '$2')} AS total FROM posts p WHERE p.id = $1`, [postId, viewer]);
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return {
    items: page.map(row => ({
      user: userRef(row.user_id, row.username, row.display_name, row.profile_image),
      at: row.created_at.toISOString(),
      isFollowing: row.following,
    })),
    nextCursor: rows.length > limit && last ? encodeCursor({ t: last.at_key, u: last.user_id }) : null,
    total,
  };
}
