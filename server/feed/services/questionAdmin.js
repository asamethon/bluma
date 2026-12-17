// Yazara Sor moderasyonu ve saklama (PR 4.10; plan §5, §10).
//   questionReportQueue    GET /admin/question-reports: soru başına gruplu, en çok bildirilen önce.
//                          Soranın kimliği YALNIZ burada döner (kural ihlali incelemesi; §0-4).
//   resolveQuestionReports POST /admin/questions/:id/resolve { action: remove | dismiss }
//   cleanupQuestions       saatlik: 30 günü dolan yanıtsız soru silinir; silinmiş/kaldırılmış
//                          soruların gövdesi 30 gün sonra boşaltılır (açık şikâyeti olan beklenir).
//   questionCards          birleşik admin listesi (services/adminReports.js, PR 4.12) de kullanır.
import { withTransaction } from '../db.js';
import { BadRequest, decodeCursor, encodeCursor } from '../lib/cursor.js';
import { userRef } from '../lib/serialize.js';
import { HttpError } from './createPost.js';
import { retract } from './engagement.js';

const ref = (row, prefix) => (row[`${prefix}_id`]
  ? userRef(row[`${prefix}_id`], row[`${prefix}_username`], row[`${prefix}_display_name`], row[`${prefix}_image`]) : null);

const QUESTION_SELECT = `SELECT q.id, q.body, q.anonymous, q.status, q.created_at, q.answer_post_id, q.asker_id,
    r.id AS r_id, r.username AS r_username, r.display_name AS r_display_name, r.profile_image AS r_image,
    a.id AS a_id, a.username AS a_username, a.display_name AS a_display_name, a.profile_image AS a_image
  FROM questions q LEFT JOIN users r ON r.id = q.recipient_id LEFT JOIN users a ON a.id = q.asker_id`;

/** Moderasyon kartları: Map<id(number), question>. Anonim soruda da soran görünür (yalnız admin). */
export async function questionCards(db, ids) {
  if (!ids.length) return new Map();
  const { rows } = await db.query(`${QUESTION_SELECT} WHERE q.id = ANY ($1::bigint[])`, [ids]);
  return new Map(rows.map(row => [Number(row.id), {
    id: String(row.id), body: row.body, anonymous: row.anonymous, status: row.status,
    createdAt: row.created_at.toISOString(),
    answerPostId: row.answer_post_id ? String(row.answer_post_id) : null,
    recipient: ref(row, 'r'),
    // Silinmiş hesapta null.
    askerId: row.asker_id, asker: ref(row, 'a'),
  }]));
}

export async function questionReportQueue(db, { status = 'open', cursor: raw, limit }) {
  const cursor = decodeCursor(raw, { n: 'number', id: 'number' });
  const { rows } = await db.query(
    `SELECT question_id, count(*) AS reports, array_agg(DISTINCT reason) AS reasons,
            min(created_at) AS first_at, max(created_at) AS last_at,
            json_agg(json_build_object('reporterId', reporter_id, 'reason', reason, 'note', note,
              'createdAt', created_at) ORDER BY created_at) AS entries
       FROM question_reports WHERE status = $1 GROUP BY question_id
     HAVING $2::int IS NULL OR (count(*), question_id) < ($2::int, $3::bigint)
      ORDER BY count(*) DESC, question_id DESC LIMIT $4`,
    [status, cursor?.n ?? null, cursor?.id ?? null, limit]);
  const cards = await questionCards(db, rows.map(row => row.question_id));
  const last = rows.at(-1);
  return {
    items: rows.filter(row => cards.has(Number(row.question_id))).map(row => ({
      question: cards.get(Number(row.question_id)),
      reports: row.reports, reasons: row.reasons,
      firstAt: row.first_at.toISOString(), lastAt: row.last_at.toISOString(), entries: row.entries,
    })),
    nextCursor: rows.length === limit ? encodeCursor({ n: last.reports, id: last.question_id }) : null,
  };
}

/** remove: soru kaldırılır, yanıtı varsa Akış'tan da (hidden_at). Bütün açık şikâyetler kapanır. */
export async function resolveQuestionReports(pool, admin, id, action) {
  if (!['remove', 'dismiss'].includes(action)) throw new BadRequest('bad_input');
  return withTransaction(pool, async tx => {
    const outcome = action === 'remove' ? 'removed' : 'dismissed';
    const { rows } = await tx.query(
      `UPDATE question_reports SET status = $3, resolved_by = $2, resolved_at = now()
        WHERE question_id = $1 AND status = 'open' RETURNING reporter_id`, [id, admin, outcome]);
    if (!rows.length) throw new HttpError(404, 'no_open_reports');
    if (action === 'remove') {
      const { rows: [question] } = await tx.query(
        "UPDATE questions SET status = 'removed', resolved_at = now() WHERE id = $1 RETURNING answer_post_id", [id]);
      if (question?.answer_post_id) await retract(tx, question.answer_post_id, 'hidden_at');
    }
    return { resolved: rows.length };
  });
}

export async function cleanupQuestions(pool) {
  const openReport = "EXISTS (SELECT 1 FROM question_reports r WHERE r.question_id = q.id AND r.status = 'open')";
  const { rowCount: expired } = await pool.query(
    `UPDATE questions q SET status = 'deleted', resolved_at = now(), body = ''
      WHERE q.status = 'pending' AND q.created_at < now() - interval '30 days' AND NOT ${openReport}`);
  const { rowCount: emptied } = await pool.query(
    `UPDATE questions q SET body = ''
      WHERE q.status IN ('deleted', 'removed') AND q.body <> '' AND q.resolved_at < now() - interval '30 days'
        AND NOT ${openReport}`);
  return expired + emptied;
}
