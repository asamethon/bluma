// Gönderi kimliklerinden istemciye gidecek tam kartlar. Listeler önce
// sıralı kimlikleri seçer, sonra burada tek sorguyla doldurur. Görünürlük
// burada bir kez daha uygulanır: alıntılanan gönderi gibi dolaylı yoldan
// gelen kimlikler de süzülsün.
import { engagerCount, notBlocked, visible } from './visibility.js';
import { serializePost } from './serialize.js';

const SELECT = `
SELECT p.*,
  u.username, u.display_name, u.profile_image,
  s.title AS s_title, s.author_id AS s_author_id, s.cover_image AS s_cover, s.category AS s_category,
  s.chapters_count AS s_chapters, s.views_count AS s_views, s.reading_time AS s_reading,
  s.is_completed AS s_completed, s.is_adult AS s_adult, s.is_hidden AS s_hidden,
  s.chapter_ids AS s_chapter_ids, s.chapter_titles AS s_chapter_titles,
  su.username AS su_username, su.display_name AS su_display_name, su.profile_image AS su_profile_image,
  ls.title AS ls_title, ls.author_id AS ls_author_id, ls.chapters_count AS ls_chapters,
  ls.chapter_ids AS ls_chapter_ids, ls.chapter_titles AS ls_chapter_titles,
  lsu.username AS lsu_username, lsu.display_name AS lsu_display_name, lsu.profile_image AS lsu_profile_image,
  (SELECT json_agg(json_build_object('label', o.label, 'votes', o.votes_count) ORDER BY o.idx)
     FROM poll_options o WHERE o.post_id = p.id) AS poll_options,
  (SELECT pv.idx FROM poll_votes pv WHERE pv.post_id = p.id AND pv.user_id = $2) AS my_vote,
  EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = $2) AS liked,
  EXISTS (SELECT 1 FROM reposts r WHERE r.post_id = p.id AND r.user_id = $2) AS reposted,
  -- Yazarın kendi gönderisinde sayılar, beğenenler/paylaşanlar listesiyle aynı süzgeçten.
  CASE WHEN p.author_id = $2 THEN ${engagerCount('post_likes', 'p', '$2')} END AS own_likes,
  CASE WHEN p.author_id = $2 THEN ${engagerCount('reposts', 'p', '$2')} END AS own_reposts,
  (p.is_theory AND EXISTS (SELECT 1 FROM post_likes al
     WHERE al.post_id = p.id AND al.user_id = ls.author_id)) AS author_liked,
  q.body AS q_body, q.anonymous AS q_anonymous,
  qu.id AS qu_id, qu.username AS qu_username, qu.display_name AS qu_display_name, qu.profile_image AS qu_profile_image,
  (SELECT json_agg(json_build_object('id', mu.id, 'username', mu.username))
     FROM users mu WHERE mu.id = ANY (p.mentions)) AS mention_users,
  CASE WHEN $2::text IS NULL OR rt.deleted_at IS NOT NULL OR rt.hidden_at IS NOT NULL THEN false
       WHEN rt.author_id = $2 THEN true
       WHEN NOT ${notBlocked('rt.author_id', '$2')} THEN false
       WHEN rt.reply_policy = 'everyone' THEN true
       WHEN rt.reply_policy = 'following' THEN EXISTS (
         SELECT 1 FROM follows rf WHERE rf.follower_id = rt.author_id AND rf.followee_id = $2)
       ELSE $2 = ANY (rt.mentions) END AS can_reply
FROM posts p
LEFT JOIN users u ON u.id = p.author_id
LEFT JOIN stories s ON s.id = p.story_id
LEFT JOIN users su ON su.id = s.author_id
LEFT JOIN stories ls ON ls.id = p.link_story_id
LEFT JOIN users lsu ON lsu.id = ls.author_id
LEFT JOIN posts rt ON rt.id = COALESCE(p.root_id, p.id)
LEFT JOIN questions q ON q.id = p.question_id
-- Anonim soruda soran hiç seçilmez (Yazara Sor gizliliği).
LEFT JOIN users qu ON qu.id = q.asker_id AND NOT q.anonymous
WHERE p.id = ANY ($1::bigint[])`;

const VISIBLE_SQL = `${SELECT} AND ${visible('p', 'u', '$2')}`;

/**
 * @param db pg havuzu ya da istemcisi
 * @param {number[]} ids
 * @param {string|null} viewer
 * @param {{ raw?: boolean }} options raw: görünürlük süzmesiz (yalnız admin kuyruğu)
 * @returns {Promise<Map<number, object>>} kimlik → kart; görünmeyenler yok
 */
export async function hydratePosts(db, ids, viewer, { raw = false } = {}) {
  const unique = [...new Set(ids)].filter(Boolean);
  if (!unique.length) return new Map();
  const { rows } = await db.query(raw ? SELECT : VISIBLE_SQL, [unique, viewer]);
  const quotedIds = rows.map(row => row.quoted_post_id).filter(Boolean);
  const quoted = quotedIds.length ? await hydrateQuoted(db, quotedIds, viewer) : new Map();
  return new Map(rows.map(row => [row.id, serializePost(row, quoted)]));
}

// Alıntılanan gönderi bir seviye açılır; onun alıntısı yalnız kimlik olarak kalır.
async function hydrateQuoted(db, ids, viewer) {
  const { rows } = await db.query(VISIBLE_SQL, [[...new Set(ids)], viewer]);
  return new Map(rows.map(row => [row.id, serializePost(row, new Map())]));
}

/**
 * Sıralı kimlik listesi → aynı sırada liste öğeleri (görünmeyenler atlanır).
 * Bütün listeler aynı zarfı kullanır: { type: 'post', key, post }.
 */
export async function postItems(db, ids, viewer) {
  const posts = await hydratePosts(db, ids, viewer);
  return ids.filter(id => posts.has(id)).map(id => ({ type: 'post', key: `p:${id}`, post: posts.get(id) }));
}
