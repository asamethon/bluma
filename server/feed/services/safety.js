// Sessize alma, şikâyet ve moderasyon kuyruğu.
// Engelleme Firestore'da kalır (users/{uid}/blocked) ve sync ile yansır;
// "Engellenenler" sekmesi istemcide mevcut engelleme servisinden okunur.
import { withTransaction } from '../db.js';
import { BadRequest, decodeCursor, encodeCursor } from '../lib/cursor.js';
import { hydratePosts } from '../lib/hydrate.js';
import { userRef } from '../lib/serialize.js';
import { normalizeTag } from '../lib/text.js';
import { HttpError } from './createPost.js';
import { retract } from './engagement.js';

export const REPORT_REASONS = ['spam', 'harassment', 'hate', 'sexual', 'minors', 'violence_self_harm',
  'untagged_spoiler', 'other'];

/** Hedef: { userId } ya da { tag }. */
function muteTarget(input) {
  if (typeof input?.userId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(input.userId)) return { userId: input.userId };
  const tag = normalizeTag(input?.tag);
  if (tag) return { tag };
  throw new BadRequest('bad_input');
}

export async function mute(db, viewer, input) {
  const target = muteTarget(input);
  if (target.userId === viewer) throw new BadRequest('cannot_mute_self');
  await (target.userId
    ? db.query('INSERT INTO user_mutes (user_id, muted_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [viewer, target.userId])
    : db.query('INSERT INTO tag_mutes (user_id, tag) VALUES ($1, $2) ON CONFLICT DO NOTHING', [viewer, target.tag]));
  return target;
}

export async function unmute(db, viewer, input) {
  const target = muteTarget(input);
  await (target.userId
    ? db.query('DELETE FROM user_mutes WHERE user_id = $1 AND muted_id = $2', [viewer, target.userId])
    : db.query('DELETE FROM tag_mutes WHERE user_id = $1 AND tag = $2', [viewer, target.tag]));
  return target;
}

/** Sessize Alınanlar ekranı: kişiler ve etiketler, en yeni önce. */
export async function listMutes(db, viewer) {
  const [{ rows: users }, { rows: tags }] = await Promise.all([
    db.query(`SELECT m.muted_id, m.created_at, u.username, u.display_name, u.profile_image
                FROM user_mutes m LEFT JOIN users u ON u.id = m.muted_id
               WHERE m.user_id = $1 ORDER BY m.created_at DESC`, [viewer]),
    db.query('SELECT tag, created_at FROM tag_mutes WHERE user_id = $1 ORDER BY created_at DESC', [viewer]),
  ]);
  return {
    users: users.map(row => ({ user: userRef(row.muted_id, row.username, row.display_name, row.profile_image),
      mutedAt: row.created_at.toISOString() })),
    tags: tags.map(row => ({ tag: row.tag, mutedAt: row.created_at.toISOString() })),
  };
}

/** Şikâyet: aynı kişi aynı gönderiyi bir kez bildirir (tekrar 200, yeni kayıt yok). */
export async function report(db, viewer, input) {
  const postId = Number(input?.postId);
  if (!Number.isSafeInteger(postId) || postId <= 0 || !REPORT_REASONS.includes(input?.reason)) {
    throw new BadRequest('bad_input');
  }
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 300) || null : null;
  const { rows: [post] } = await db.query('SELECT author_id FROM posts WHERE id = $1 AND deleted_at IS NULL', [postId]);
  if (!post) throw new HttpError(404, 'post_not_found');
  if (post.author_id === viewer) throw new BadRequest('cannot_report_self');
  const { rowCount } = await db.query(
    `INSERT INTO reports (reporter_id, post_id, target_id, reason, note) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (reporter_id, post_id) DO NOTHING`, [viewer, postId, post.author_id, input.reason, note]);
  return { created: rowCount === 1 };
}

/** Moderasyon kuyruğu: açık şikâyeti olan gönderiler, en çok bildirilen önce. */
export async function reportQueue(db, { status = 'open', cursor: raw, limit }) {
  const cursor = decodeCursor(raw, { n: 'number', id: 'number' });
  const { rows } = await db.query(
    `SELECT post_id, count(*) AS reports, array_agg(DISTINCT reason) AS reasons,
            min(created_at) AS first_at, max(created_at) AS last_at,
            json_agg(json_build_object('reporterId', reporter_id, 'reason', reason, 'note', note,
              'createdAt', created_at) ORDER BY created_at) AS entries
       FROM reports WHERE status = $1 GROUP BY post_id
     HAVING $2::int IS NULL OR (count(*), post_id) < ($2::int, $3::bigint)
      ORDER BY count(*) DESC, post_id DESC LIMIT $4`,
    [status, cursor?.n ?? null, cursor?.id ?? null, limit]);
  const posts = await hydratePosts(db, rows.map(row => row.post_id), null, { raw: true });
  const last = rows.at(-1);
  return {
    items: rows.map(row => ({ post: posts.get(row.post_id) ?? null, reports: row.reports, reasons: row.reasons,
      firstAt: row.first_at.toISOString(), lastAt: row.last_at.toISOString(), entries: row.entries })),
    nextCursor: rows.length === limit ? encodeCursor({ n: last.reports, id: last.post_id }) : null,
  };
}

/**
 * action: remove (gönderi kaldırılır) | dismiss. Gönderinin bütün açık şikâyetleri kapanır.
 * Şikâyet edenler ve sonuç döner (bildirim için; yanıtta gösterilmez).
 */
export async function resolveReports(pool, admin, postId, action) {
  if (!['remove', 'dismiss'].includes(action)) throw new BadRequest('bad_input');
  return withTransaction(pool, async tx => {
    if (action === 'remove') await retract(tx, postId, 'hidden_at');
    const outcome = action === 'remove' ? 'removed' : 'dismissed';
    const { rows } = await tx.query(
      `UPDATE reports SET status = $3, resolved_by = $2, resolved_at = now()
        WHERE post_id = $1 AND status = 'open' RETURNING reporter_id`, [postId, admin, outcome]);
    if (!rows.length && action === 'dismiss') throw new HttpError(404, 'no_open_reports');
    return { resolved: rows.length, outcome, reporterIds: [...new Set(rows.map(row => row.reporter_id))] };
  });
}
