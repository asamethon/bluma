// Birleşik moderasyon kuyruğu (v4 Faz 4, PR 4.12; plan §7 "Admin: GET /v1/admin/reports genişler").
//   reportQueue            GET /admin/reports: gönderi + Yazara Sor sorusu + prömiyer sohbet mesajı
//                          şikâyetleri TEK liste; hedef başına gruplu, en çok bildirilen önce.
//                          Her öğede `kind` (post · question · premiere_message) ve o türün kartı.
//                          Gönderi öğesinin şekli değişmedi (eski admin istemcisi `post` okur).
//   resolvePremiereReports POST /admin/premiere-messages/:id/resolve { action: remove | dismiss }
// Soru kararı: POST /admin/questions/:id/resolve (services/questionAdmin.js); gönderi kararı
// services/safety.js. Taşınmış sohbet mesajı (oda kapandı) Firestore'da bölüm yorumudur: kaldırma
// Postgres kopyasını siler, yorum yorum moderasyonundan kalkar.
import { withTransaction } from '../db.js';
import { BadRequest, decodeCursor, encodeCursor } from '../lib/cursor.js';
import { hydratePosts } from '../lib/hydrate.js';
import { userRef } from '../lib/serialize.js';
import { HttpError } from './createPost.js';
import { questionCards } from './questionAdmin.js';


const grouped = (kind, table, column, note) => `
  SELECT '${kind}'::text AS kind, ${column}::bigint AS id, count(*)::int AS reports,
         array_agg(DISTINCT reason) AS reasons, min(created_at) AS first_at, max(created_at) AS last_at,
         json_agg(json_build_object('reporterId', reporter_id, 'reason', reason, 'note', ${note},
           'createdAt', created_at) ORDER BY created_at) AS entries
    FROM ${table} WHERE status = $1 GROUP BY ${column}`;

async function premiereMessageCards(db, ids) {
  if (!ids.length) return new Map();
  const { rows } = await db.query(
    `SELECT m.id, m.chapter_id, m.body, m.quote_text, m.created_at, m.deleted_at, p.story_id, p.moved_at,
            s.title AS story_title, u.id AS u_id, u.username, u.display_name, u.profile_image
       FROM premiere_messages m JOIN premieres p ON p.chapter_id = m.chapter_id
       LEFT JOIN stories s ON s.id = p.story_id LEFT JOIN users u ON u.id = m.user_id
      WHERE m.id = ANY ($1::bigint[])`, [ids]);
  return new Map(rows.map(row => [Number(row.id), {
    id: String(row.id), chapterId: row.chapter_id, storyId: row.story_id, storyTitle: row.story_title ?? null,
    body: row.body, quoteText: row.quote_text, createdAt: row.created_at.toISOString(),
    deleted: Boolean(row.deleted_at), moved: Boolean(row.moved_at),
    author: row.u_id ? userRef(row.u_id, row.username, row.display_name, row.profile_image) : null,
  }]));
}

export async function reportQueue(db, { status = 'open', cursor: raw, limit }) {
  const cursor = decodeCursor(raw, { n: 'number', k: 'string', id: 'number' });
  const { rows } = await db.query(
    `SELECT * FROM (${grouped('post', 'reports', 'post_id', 'note')}
       UNION ALL ${grouped('question', 'question_reports', 'question_id', 'note')}
       UNION ALL ${grouped('premiere_message', 'premiere_reports', 'message_id', 'NULL::text')}) g
      WHERE $2::int IS NULL OR (g.reports, g.kind, g.id) < ($2::int, $3::text, $4::bigint)
      ORDER BY g.reports DESC, g.kind DESC, g.id DESC LIMIT $5`,
    [status, cursor?.n ?? null, cursor?.k ?? null, cursor?.id ?? null, limit]);
  const idsOf = kind => rows.filter(row => row.kind === kind).map(row => Number(row.id));
  const [posts, questions, messages] = await Promise.all([
    hydratePosts(db, idsOf('post'), null, { raw: true }),
    questionCards(db, idsOf('question')),
    premiereMessageCards(db, idsOf('premiere_message')),
  ]);
  const card = row => {
    const id = Number(row.id);
    if (row.kind === 'post') return { post: posts.get(id) ?? null };
    if (row.kind === 'question') return { question: questions.get(id) ?? null };
    return { message: messages.get(id) ?? null };
  };
  const last = rows.at(-1);
  return {
    items: rows.map(row => ({ kind: row.kind, ...card(row), reports: row.reports, reasons: row.reasons,
      firstAt: row.first_at.toISOString(), lastAt: row.last_at.toISOString(), entries: row.entries })),
    nextCursor: rows.length === limit ? encodeCursor({ n: last.reports, k: last.kind, id: Number(last.id) }) : null,
  };
}

/** remove: mesaj sohbetten kalkar (deleted_at). Mesajın bütün açık şikâyetleri kapanır. */
export async function resolvePremiereReports(pool, admin, messageId, action) {
  if (!['remove', 'dismiss'].includes(action)) throw new BadRequest('bad_input');
  return withTransaction(pool, async tx => {
    const outcome = action === 'remove' ? 'removed' : 'dismissed';
    const { rows } = await tx.query(
      `UPDATE premiere_reports SET status = $3, resolved_by = $2, resolved_at = now()
        WHERE message_id = $1 AND status = 'open' RETURNING reporter_id`, [messageId, admin, outcome]);
    if (!rows.length) throw new HttpError(404, 'no_open_reports');
    if (action === 'remove') {
      await tx.query('UPDATE premiere_messages SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL', [messageId]);
    }
    return { resolved: rows.length };
  });
}
