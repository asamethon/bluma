// Senin İçin, Takip ve yeni gönderi sayısı.
import { decodeCursor, encodeCursor } from '../lib/cursor.js';
import { FOR_YOU_WINDOW_HOURS, scoreSql } from '../lib/ranking.js';
import { discoverable } from '../lib/visibility.js';
import { followingItemsSql, hydrateItems } from './items.js';

/** Senin İçin: son 72 saatin herkese açık kök gönderileri, skora göre. */
export async function forYou(db, viewer, { cursor: raw, limit }) {
  const cursor = decodeCursor(raw, { asOf: 'string', s: 'number', id: 'number' });
  const asOf = cursor ? new Date(cursor.asOf) : new Date();
  if (Number.isNaN(asOf.getTime())) return { items: [], nextCursor: null };
  const { rows } = await db.query(
    `SELECT c.id, c.score FROM (
       SELECT p.id, ${scoreSql('p', '$2::timestamptz')} AS score
         FROM posts p LEFT JOIN users u ON u.id = p.author_id
        WHERE p.depth = 0
          AND p.created_at > $2::timestamptz - make_interval(hours => $3)
          AND p.created_at <= $2::timestamptz
          AND ${discoverable('p', 'u', '$1')}) c
      WHERE $4::float8 IS NULL OR (c.score, c.id) < ($4::float8, $5::bigint)
      ORDER BY c.score DESC, c.id DESC
      LIMIT $6`,
    [viewer, asOf, FOR_YOU_WINDOW_HOURS, cursor?.s ?? null, cursor?.id ?? null, limit],
  );
  const items = await hydrateItems(db, rows.map(row => ({ type: 'post', postId: row.id, key: `p:${row.id}` })), viewer);
  const last = rows.at(-1);
  return {
    items,
    nextCursor: rows.length === limit ? encodeCursor({ asOf: asOf.toISOString(), s: last.score, id: last.id }) : null,
  };
}

/** Takip: takip ettiklerin (ve kendin) — gönderi, yeniden paylaşım, pano; kronolojik. */
export async function following(db, viewer, { cursor: raw, limit }) {
  const cursor = decodeCursor(raw, { t: 'number', k: 'string' });
  const { rows } = await db.query(
    `${followingItemsSql('$1')}
     SELECT * FROM items
      WHERE $2::bigint IS NULL OR (ts_us, key) < ($2::bigint, $3::text)
      ORDER BY ts_us DESC, key DESC
      LIMIT $4`,
    [viewer, cursor?.t ?? null, cursor?.k ?? null, limit],
  );
  const items = await hydrateItems(db, rows.map(toItemRef), viewer);
  const last = rows.at(-1);
  return { items, nextCursor: rows.length === limit ? encodeCursor({ t: last.ts_us, k: last.key }) : null };
}

const toItemRef = row => ({ type: row.type, postId: row.post_id, actorId: row.actor_id, boardId: row.board_id,
  key: row.key, at: row.ts });

const NEW_COUNT_CAP = 99;

/**
 * Liste başından bu yana gelenler (balon için). Kendi gönderilerin sayılmaz.
 * `since`: istemcinin elindeki en yeni öğenin zamanı (ISO).
 */
export async function newCount(db, viewer, { tab, since }) {
  const sinceDate = new Date(since);
  if (Number.isNaN(sinceDate.getTime())) return { count: 0, authors: [] };
  const sql = tab === 'following'
    ? `${followingItemsSql('$1')}
       SELECT actor_id AS author_id, ts FROM items
        WHERE ts > $2::timestamptz AND actor_id IS DISTINCT FROM $1
        ORDER BY ts DESC LIMIT ${NEW_COUNT_CAP}`
    : `SELECT p.author_id, p.created_at AS ts FROM posts p LEFT JOIN users u ON u.id = p.author_id
        WHERE p.depth = 0 AND p.created_at > $2::timestamptz AND p.author_id IS DISTINCT FROM $1
          AND p.created_at > now() - make_interval(hours => ${FOR_YOU_WINDOW_HOURS})
          AND ${discoverable('p', 'u', '$1')}
        ORDER BY p.created_at DESC LIMIT ${NEW_COUNT_CAP}`;
  const { rows } = await db.query(sql, [viewer, sinceDate]);
  // Balon avatarları: en yeni 3 farklı kişi.
  const authorIds = [...new Set(rows.map(row => row.author_id).filter(Boolean))].slice(0, 3);
  const { rows: users } = authorIds.length
    ? await db.query('SELECT id, profile_image FROM users WHERE id = ANY ($1)', [authorIds])
    : { rows: [] };
  const images = new Map(users.map(user => [user.id, user.profile_image]));
  return { count: rows.length, capped: rows.length === NEW_COUNT_CAP,
    authors: authorIds.map(id => ({ id, profileImage: images.get(id) ?? null })) };
}
