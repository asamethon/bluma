// Gönderi detayı, yanıtlar, Teoriler ve profil "Gönderiler".
import { decodeCursor, encodeCursor } from '../lib/cursor.js';
import { postItems, hydratePosts } from '../lib/hydrate.js';
import { notMuted, visible } from '../lib/visibility.js';
import { HttpError } from './createPost.js';
import { hydrateItems, profileItemsSql, profileVisibleSql } from './items.js';

const REPLY_PREVIEW = 2; // ikinci seviyeden ilk 2; kalanı "N yanıt daha"

export async function getPost(db, viewer, id) {
  const post = (await hydratePosts(db, [id], viewer)).get(id);
  if (!post) throw new HttpError(404, 'post_not_found');
  return { post };
}

/**
 * Bir gönderinin doğrudan yanıtları (eskiden yeniye), her birinin altında
 * ilk 2 alt yanıt ve kalan sayısı. Sessize alınanların yanıtları görünmez.
 */
export async function getReplies(db, viewer, id, { cursor: raw, limit }) {
  await getPost(db, viewer, id);
  const cursor = decodeCursor(raw, { id: 'number' });
  const filter = `${visible('p', 'u', '$1')} AND ${notMuted('p', '$1')}`;
  const { rows } = await db.query(
    `SELECT p.id FROM posts p LEFT JOIN users u ON u.id = p.author_id
      WHERE p.parent_id = $2 AND ($3::bigint IS NULL OR p.id > $3) AND ${filter}
      ORDER BY p.id LIMIT $4`, [viewer, id, cursor?.id ?? null, limit]);
  const ids = rows.map(row => row.id);
  const { rows: children } = ids.length ? await db.query(
    `SELECT id, parent_id, rn, total FROM (
       SELECT p.id, p.parent_id, row_number() OVER w AS rn, count(*) OVER (PARTITION BY p.parent_id) AS total
         FROM posts p LEFT JOIN users u ON u.id = p.author_id
        WHERE p.parent_id = ANY ($2) AND ${filter}
       WINDOW w AS (PARTITION BY p.parent_id ORDER BY p.id)) x
      WHERE rn <= ${REPLY_PREVIEW}`, [viewer, ids]) : { rows: [] };
  const posts = await hydratePosts(db, [...ids, ...children.map(child => child.id)], viewer);
  const items = ids.filter(replyId => posts.has(replyId)).map(replyId => {
    const own = children.filter(child => child.parent_id === replyId);
    return {
      post: posts.get(replyId),
      replies: own.map(child => posts.get(child.id)).filter(Boolean),
      moreReplies: Math.max((own[0]?.total ?? 0) - own.length, 0),
    };
  });
  return { items, nextCursor: rows.length === limit ? encodeCursor({ id: ids.at(-1) }) : null };
}

// "Yazar beğendi": hikâyenin yazarı teoriyi kalplemiş.
const AUTHOR_LIKED = `AND EXISTS (SELECT 1 FROM post_likes al JOIN stories st ON st.id = p.link_story_id
  WHERE al.post_id = p.id AND al.user_id = st.author_id)`;

/**
 * Hikâyenin Teoriler sayfası. filter: all | author_liked | most_discussed;
 * chapterId verilirse yalnız o bölüme bağlı teoriler. Örtü kararı istemcide.
 */
export async function getTheories(db, viewer, storyId, { filter = 'all', chapterId, cursor: raw, limit }) {
  const discussed = filter === 'most_discussed';
  const cursor = decodeCursor(raw, discussed ? { r: 'number', id: 'number' } : { id: 'number' });
  const extra = filter === 'author_liked' ? AUTHOR_LIKED : '';
  // Her süzgecin kendi imleç parametreleri ($4, $5); kullanılmayan parametre Postgres'te hata verir.
  const after = discussed
    ? 'AND ($4::int IS NULL OR (p.replies_count, p.id) < ($4::int, $5::bigint))'
    : 'AND ($4::bigint IS NULL OR p.id < $4::bigint)';
  const params = discussed ? [cursor?.r ?? null, cursor?.id ?? null] : [cursor?.id ?? null];
  const { rows } = await db.query(
    `SELECT p.id, p.replies_count FROM posts p LEFT JOIN users u ON u.id = p.author_id
      WHERE p.is_theory AND p.depth = 0 AND p.link_story_id = $2
        AND ($3::text IS NULL OR p.link_chapter_id = $3)
        AND ${visible('p', 'u', '$1')} AND ${notMuted('p', '$1')} ${extra} ${after}
      ORDER BY ${discussed ? 'p.replies_count DESC, p.id DESC' : 'p.id DESC'} LIMIT ${limit}`,
    [viewer, storyId, chapterId ?? null, ...params]);
  // Bölüm başına sayı: istemci "N. bölümdesin, sonrasına ait K teori örtülü" der (okuma ilerlemesi sunucuya gelmez).
  const { rows: byChapter } = await db.query(
    `SELECT array_position(s.chapter_ids, p.link_chapter_id) AS number, count(*) AS count
       FROM posts p LEFT JOIN users u ON u.id = p.author_id LEFT JOIN stories s ON s.id = p.link_story_id
      WHERE p.is_theory AND p.depth = 0 AND p.link_story_id = $2 AND ${visible('p', 'u', '$1')}
      GROUP BY 1 ORDER BY 1`,
    [viewer, storyId]);
  const total = byChapter.reduce((sum, row) => sum + row.count, 0);
  const last = rows.at(-1);
  return {
    total,
    chapters: byChapter.filter(row => row.number != null).map(row => ({ number: row.number, count: row.count })),
    items: await postItems(db, rows.map(row => row.id), viewer),
    nextCursor: rows.length === limit
      ? encodeCursor(discussed ? { r: last.replies_count, id: last.id } : { id: last.id }) : null,
  };
}

/** Profil "Gönderiler": kendi gönderileri + panosuna yazılanlar, kronolojik. */
export async function getUserPosts(db, viewer, userId, { cursor: raw, limit }) {
  const { rows: [{ ok }] } = await db.query(profileVisibleSql('$2::text', '$1::text'), [viewer, userId]);
  if (!ok) throw new HttpError(403, 'profile_private');
  const cursor = decodeCursor(raw, { t: 'number', k: 'string' });
  const { rows } = await db.query(
    `${profileItemsSql('$2::text', '$1')}
     SELECT * FROM items WHERE $3::bigint IS NULL OR (ts_us, key) < ($3::bigint, $4::text)
      ORDER BY ts_us DESC, key DESC LIMIT $5`,
    [viewer, userId, cursor?.t ?? null, cursor?.k ?? null, limit]);
  const refs = rows.map(row => ({ type: row.type, postId: row.post_id, actorId: row.actor_id,
    boardId: row.board_id, key: row.key, at: row.ts }));
  const last = rows.at(-1);
  return { items: await hydrateItems(db, refs, viewer),
    nextCursor: rows.length === limit ? encodeCursor({ t: last.ts_us, k: last.key }) : null };
}
