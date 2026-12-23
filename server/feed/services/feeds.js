// Senin İçin, Takip ve yeni gönderi sayısı.
import { decodeCursor, encodeCursor } from '../lib/cursor.js';
import { FOR_YOU_FALLBACK_DAYS, FOR_YOU_WINDOW_HOURS, eventRankSql, scoreSql } from '../lib/ranking.js';
import { discoverable } from '../lib/visibility.js';
import { followingItemsSql, hydrateItems } from './items.js';

/**
 * Senin İçin: herkese açık kök gönderiler ve olay kartları, iki bölüm:
 *   0) son 72 saat, skora göre
 *   1) 72 saat - 30 gün arası, aynı formülle (sessiz günlerde akış bitmesin)
 * Olay kartlarının skoru EVENT_WEIGHT ile çarpılır ve hikâye başına yalnız en
 * yenisi kalır (event_rank); ikisi de alt sorguda, `asOf`a göre: sayfalar kaymaz.
 * Tek sorgu, tek imleç: (bölüm, skor, id) sırası bölüm sınırında kesintisiz.
 * 30 günde de az içerik varsa liste erken biter; istemci az içerik hâlini gösterir.
 */
export async function forYou(db, viewer, { cursor: raw, limit }) {
  const cursor = decodeCursor(raw, { asOf: 'string', seg: 'number', s: 'number', id: 'number' });
  const asOf = cursor ? new Date(cursor.asOf) : new Date();
  if (Number.isNaN(asOf.getTime())) return { items: [], nextCursor: null };
  const { rows } = await db.query(
    `SELECT c.id, c.seg, c.score FROM (
       SELECT p.id, ${scoreSql('p', '$2::timestamptz')} AS score,
              CASE WHEN p.created_at > $2::timestamptz - make_interval(hours => $3) THEN 0 ELSE 1 END AS seg,
              ${eventRankSql('p')} AS event_rank
         FROM posts p LEFT JOIN users u ON u.id = p.author_id
        WHERE p.depth = 0
          AND p.created_at > $2::timestamptz - make_interval(days => $4)
          AND p.created_at <= $2::timestamptz
          AND ${discoverable('p', 'u', '$1')}) c
      WHERE c.event_rank = 1
        AND ($5::int IS NULL OR c.seg > $5::int
          OR (c.seg = $5::int AND (c.score, c.id) < ($6::float8, $7::bigint)))
      ORDER BY c.seg, c.score DESC, c.id DESC
      LIMIT $8`,
    [viewer, asOf, FOR_YOU_WINDOW_HOURS, FOR_YOU_FALLBACK_DAYS, cursor?.seg ?? null, cursor?.s ?? null,
      cursor?.id ?? null, limit],
  );
  const items = await hydrateItems(db, rows.map(row => ({ type: 'post', postId: row.id, key: `p:${row.id}` })), viewer);
  const last = rows.at(-1);
  return {
    items,
    nextCursor: rows.length === limit
      ? encodeCursor({ asOf: asOf.toISOString(), seg: last.seg, s: last.score, id: last.id }) : null,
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
  key: row.key, at: row.ts, reposters: row.reposters });

const NEW_COUNT_CAP = 99;

/**
 * Liste başından bu yana gelenler (balon için). Kendi gönderilerin sayılmaz.
 * Senin İçin'de akış gibi hikâye başına yalnız en yeni olay kartı sayılır.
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
    : `SELECT c.author_id, c.ts FROM (
         SELECT p.author_id, p.created_at AS ts, ${eventRankSql('p')} AS event_rank
           FROM posts p LEFT JOIN users u ON u.id = p.author_id
          WHERE p.depth = 0 AND p.created_at > $2::timestamptz AND p.author_id IS DISTINCT FROM $1
            AND p.created_at > now() - make_interval(hours => ${FOR_YOU_WINDOW_HOURS})
            AND ${discoverable('p', 'u', '$1')}) c
        WHERE c.event_rank = 1
        ORDER BY c.ts DESC LIMIT ${NEW_COUNT_CAP}`;
  const { rows } = await db.query(sql, [viewer, sinceDate]);
  // Balon avatarları: en yeni 3 farklı kişi.
  const authorIds = [...new Set(rows.map(row => row.author_id).filter(Boolean))].slice(0, 3);
  const { rows: users } = authorIds.length
    ? await db.query('SELECT id, display_name, profile_image FROM users WHERE id = ANY ($1)', [authorIds])
    : { rows: [] };
  // Görselsiz avatar baş harfle çizilir: ad da gider.
  const byId = new Map(users.map(user => [user.id, user]));
  return { count: rows.length, capped: rows.length === NEW_COUNT_CAP,
    authors: authorIds.map(id => ({
      id, displayName: byId.get(id)?.display_name ?? '', profileImage: byId.get(id)?.profile_image ?? null,
    })) };
}
