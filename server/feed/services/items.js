// Karışık akış öğeleri: gönderi, yeniden paylaşım, pano gönderisi.
// Takip ve profil "Gönderiler" sekmesi bu birleşimi kullanır.
import { hydratePosts } from '../lib/hydrate.js';
import { userRef } from '../lib/serialize.js';
import { follows, notBlocked, notMuted, privateOk, visible } from '../lib/visibility.js';

const ts = col => `(extract(epoch FROM ${col}) * 1000000)::bigint`;
const userNotMuted = (a, v) => `NOT EXISTS (SELECT 1 FROM user_mutes um WHERE um.user_id = ${v} AND um.muted_id = ${a})`;

/** Pano gönderisi görünür mü: iki taraf da engelsiz ve gizlilik kuralına uygun. */
const boardVisible = v => `c.is_active AND c.created_at IS NOT NULL
  AND ${notBlocked('c.author_id', v)} AND ${notBlocked('c.board_owner_id', v)}
  AND ${privateOk('ca', 'c.author_id', v)} AND ${privateOk('co', 'c.board_owner_id', v)}`;

/**
 * Takip öğeleri CTE'si (`items`). Pano gönderisi Takip'te yalnızca yazarını
 * ya da pano sahibini takip ediyorsan görünür (4 Aralık kararı).
 * Aynı gönderi bir kez gelir, en yeni olayıyla (gönderinin kendisi ya da en
 * son yeniden paylaşımı); `reposters` = gönderiyi paylaşan takip edilen sayısı
 * ("X ve N kişi daha yeniden paylaştı").
 */
export const followingItemsSql = v => `
WITH f AS (SELECT followee_id AS id FROM follows WHERE follower_id = ${v} UNION SELECT ${v}::text),
raw AS (
  SELECT 'post' AS type, p.id AS post_id, p.author_id AS actor_id, NULL::text AS board_id,
         p.created_at AS ts, ${ts('p.created_at')} AS ts_us, 'p:' || p.id AS key
    FROM posts p LEFT JOIN users u ON u.id = p.author_id
   WHERE p.depth = 0 AND p.author_id IN (SELECT id FROM f)
     AND ${visible('p', 'u', v)} AND ${notMuted('p', v)}
  UNION ALL
  SELECT 'repost', p.id, r.user_id, NULL, r.created_at, ${ts('r.created_at')}, 'r:' || p.id || ':' || r.user_id
    FROM reposts r JOIN posts p ON p.id = r.post_id LEFT JOIN users u ON u.id = p.author_id
   WHERE r.user_id IN (SELECT id FROM f)
     AND ${visible('p', 'u', v)} AND ${notMuted('p', v)}
     AND ${userNotMuted('r.user_id', v)} AND ${notBlocked('r.user_id', v)}
  UNION ALL
  SELECT 'board', NULL, c.author_id, c.id, c.created_at, ${ts('c.created_at')}, 'b:' || c.id
    FROM conversations c
    LEFT JOIN users ca ON ca.id = c.author_id LEFT JOIN users co ON co.id = c.board_owner_id
   WHERE (c.author_id IN (SELECT id FROM f) OR c.board_owner_id IN (SELECT id FROM f))
     AND ${boardVisible(v)} AND ${userNotMuted('c.author_id', v)}
),
latest AS (
  SELECT DISTINCT ON (COALESCE(post_id::text, key)) * FROM raw
   ORDER BY COALESCE(post_id::text, key), ts_us DESC, key DESC
),
items AS (
  SELECT l.*, CASE WHEN l.type = 'repost'
    THEN (SELECT count(*) FROM raw r WHERE r.type = 'repost' AND r.post_id = l.post_id)::int ELSE 0 END AS reposters
    FROM latest l
)`;

/**
 * Profil "Gönderiler": kişinin kök gönderileri (olay kartları dahil) ve
 * panosuna yazılanlar. `u` = profil sahibi parametresi.
 */
export const profileItemsSql = (u, v) => `
WITH items AS (
  SELECT 'post' AS type, p.id AS post_id, p.author_id AS actor_id, NULL::text AS board_id,
         p.created_at AS ts, ${ts('p.created_at')} AS ts_us, 'p:' || p.id AS key
    FROM posts p LEFT JOIN users u ON u.id = p.author_id
   WHERE p.depth = 0 AND p.author_id = ${u} AND ${visible('p', 'u', v)}
  UNION ALL
  SELECT 'board', NULL, c.author_id, c.id, c.created_at, ${ts('c.created_at')}, 'b:' || c.id
    FROM conversations c
    LEFT JOIN users ca ON ca.id = c.author_id LEFT JOIN users co ON co.id = c.board_owner_id
   WHERE c.board_owner_id = ${u} AND ${boardVisible(v)}
)`;

/** Profil görülebilir mi (gizli hesap / engel). */
export const profileVisibleSql = (u, v) => `SELECT
  ${notBlocked(u, v)} AND (NOT COALESCE((SELECT private_account FROM users WHERE id = ${u}), false)
    OR ${u} = ${v} OR ${follows(u, v)}) AS ok`;

async function loadUsers(db, ids) {
  if (!ids.length) return new Map();
  const { rows } = await db.query(
    'SELECT id, username, display_name, profile_image FROM users WHERE id = ANY ($1)', [ids]);
  return new Map(rows.map(row => [row.id, userRef(row.id, row.username, row.display_name, row.profile_image)]));
}

async function loadBoards(db, ids) {
  if (!ids.length) return new Map();
  const { rows } = await db.query(
    `SELECT id, author_id, board_owner_id, title, content, image, likes_count, comments_count, created_at
       FROM conversations WHERE id = ANY ($1)`, [ids]);
  return new Map(rows.map(row => [row.id, row]));
}

/** Öğe referansları → istemci öğeleri (sıra korunur, görünmeyenler atlanır). */
export async function hydrateItems(db, refs, viewer) {
  const posts = await hydratePosts(db, refs.map(ref => ref.postId), viewer);
  const boards = await loadBoards(db, refs.filter(ref => ref.type === 'board').map(ref => ref.boardId));
  const userIds = new Set();
  refs.forEach(ref => ref.type === 'repost' && userIds.add(ref.actorId));
  boards.forEach(board => { userIds.add(board.author_id); userIds.add(board.board_owner_id); });
  const users = await loadUsers(db, [...userIds]);
  const user = id => users.get(id) ?? userRef(id);

  return refs.flatMap(ref => {
    if (ref.type === 'board') {
      const board = boards.get(ref.boardId);
      if (!board) return [];
      return [{ type: 'board', key: ref.key, board: {
        id: board.id, author: user(board.author_id), owner: user(board.board_owner_id),
        // Kendi panosuna yazdıysa "A ▸ B" yok: istemci owner.id === author.id'ye bakar.
        title: board.title, content: board.content, image: board.image,
        likesCount: board.likes_count, commentsCount: board.comments_count,
        createdAt: board.created_at.toISOString(),
      } }];
    }
    const post = posts.get(ref.postId);
    if (!post) return [];
    if (ref.type === 'repost') {
      const others = Math.max(0, (ref.reposters ?? 1) - 1);
      return [{ type: 'repost', key: ref.key, by: user(ref.actorId), others, at: ref.at.toISOString(), post }];
    }
    return [{ type: 'post', key: ref.key, post }];
  });
}
