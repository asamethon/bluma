// Yazara Sor: yazarın gelen kutusu (PR 4.10; plan §5). Hepsi yalnız alıcıya.
//   inbox           GET /questions/inbox?status=pending|answered
//   answerQuestion  POST /questions/:id/answer → Akış gönderisi (posts.question_id) + question_answered
//   deleteQuestion  DELETE /questions/:id (yalnız yanıt bekleyen; yanıtlanan, yanıt silinerek gider)
//   reportQuestion  POST /questions/:id/report
// GİZLİLİK: anonim soruda `asker` hiç doldurulmaz (sorgu kimliği seçmez). Adlı sorunun soranı
// sonradan engellendiyse soru kutudan düşer; anonim soru düşmez (yoksa engelden kim olduğu
// çıkarılırdı).
import { withTransaction } from '../db.js';
import { BadRequest, decodeCursor, encodeCursor } from '../lib/cursor.js';
import { hydratePosts } from '../lib/hydrate.js';
import { questionAnsweredNotice } from '../lib/questionNotices.js';
import { userRef } from '../lib/serialize.js';
import { extractTags } from '../lib/text.js';
import { notBlocked } from '../lib/visibility.js';
import { HttpError, resolveMentions } from './createPost.js';
import { REPORT_REASONS } from './safety.js';

const ANSWER_MAX = 500;

export async function inbox(db, viewer, { status, cursor: raw, limit }) {
  const cursor = decodeCursor(raw, { at: 'string', id: 'number' });
  const { rows } = await db.query(
    `SELECT q.id, q.body, q.anonymous, q.status, q.created_at, q.resolved_at, q.answer_post_id,
            au.id AS a_id, au.username AS a_username, au.display_name AS a_display_name, au.profile_image AS a_image
       FROM questions q
       LEFT JOIN users au ON au.id = q.asker_id AND NOT q.anonymous
      WHERE q.recipient_id = $1 AND q.status = $2
        AND (q.anonymous OR q.asker_id IS NULL OR ${notBlocked('q.asker_id', '$1')})
        AND ($3::timestamptz IS NULL OR (q.created_at, q.id) < ($3::timestamptz, $4::bigint))
      ORDER BY q.created_at DESC, q.id DESC LIMIT $5`,
    [viewer, status, cursor?.at ?? null, cursor?.id ?? null, limit]);
  const last = rows.at(-1);
  const page = {
    items: rows.map(row => ({
      id: String(row.id),
      body: row.body,
      anonymous: row.anonymous,
      asker: row.a_id ? userRef(row.a_id, row.a_username, row.a_display_name, row.a_image) : null,
      status: row.status,
      createdAt: row.created_at.toISOString(),
      answeredAt: row.status === 'answered' ? row.resolved_at?.toISOString() ?? null : null,
      answerPostId: row.answer_post_id ? String(row.answer_post_id) : null,
    })),
    nextCursor: rows.length === limit ? encodeCursor({ at: last.created_at.toISOString(), id: last.id }) : null,
  };
  if (!cursor) {
    const { rows: [count] } = await db.query(
      `SELECT count(*) AS n FROM questions q WHERE q.recipient_id = $1 AND q.status = 'pending'
          AND (q.anonymous OR q.asker_id IS NULL OR ${notBlocked('q.asker_id', '$1')})`, [viewer]);
    page.pendingCount = count.n;
  }
  return page;
}

/** Alıcının sorusu, kilitli; başkasınınki ya da yoksa 404 (varlığı ele verilmez). */
async function ownQuestion(tx, viewer, id) {
  const { rows: [row] } = await tx.query(
    'SELECT * FROM questions WHERE id = $1 AND recipient_id = $2 FOR UPDATE', [id, viewer]);
  if (!row || row.status === 'deleted' || row.status === 'removed') throw new HttpError(404, 'question_not_found');
  return row;
}

export function parseAnswer(input) {
  if (typeof input?.body !== 'string') throw new BadRequest('bad_input');
  const body = input.body.trim();
  if (!body) throw new BadRequest('empty_body');
  if (Array.from(body).length > ANSWER_MAX) throw new BadRequest('too_long');
  return body;
}

export async function answerQuestion(pool, notifier, viewer, id, body) {
  const { postId, notice } = await withTransaction(pool, async tx => {
    const question = await ownQuestion(tx, viewer, id);
    if (question.status === 'answered') throw new HttpError(409, 'already_answered');
    const mentions = await resolveMentions(tx, body, viewer);
    const tags = extractTags(body);
    const { rows: [post] } = await tx.query(
      `INSERT INTO posts (author_id, body, mentions, tags, question_id) VALUES ($1, $2, $3, $4, $5)
       RETURNING id, created_at`, [viewer, body, mentions, tags, id]);
    if (tags.length) {
      await tx.query('INSERT INTO post_tags (tag, post_id, created_at) SELECT unnest($1::text[]), $2, $3',
        [tags, post.id, post.created_at]);
    }
    await tx.query(
      "UPDATE questions SET status = 'answered', answer_post_id = $2, resolved_at = now() WHERE id = $1", [id, post.id]);
    // Soran hesabını sildiyse ya da aradaki engel varsa bildirim yok.
    const { rows: [asker] } = question.asker_id ? await tx.query(
      `SELECT ${notBlocked('$1::text', '$2::text')} AS ok,
              (SELECT COALESCE(NULLIF(display_name, ''), username) FROM users WHERE id = $2) AS name`,
      [question.asker_id, viewer]) : { rows: [null] };
    return {
      postId: post.id,
      notice: asker?.ok ? questionAnsweredNotice({ questionId: id, askerId: question.asker_id, authorId: viewer,
        authorName: asker.name || 'Yazar', postId: post.id }) : null,
    };
  });
  if (notice) {
    notifier.questionNotices([notice])
      .catch(error => console.error('[questions] yanıt bildirimi yazılamadı:', error.message));
  }
  return { post: (await hydratePosts(pool, [postId], viewer)).get(postId) };
}

export async function deleteQuestion(pool, viewer, id) {
  await withTransaction(pool, async tx => {
    const question = await ownQuestion(tx, viewer, id);
    if (question.status === 'answered') throw new HttpError(409, 'already_answered');
    await tx.query("UPDATE questions SET status = 'deleted', resolved_at = now() WHERE id = $1", [id]);
  });
}

/** Şikâyet: yalnız alıcı, soru başına bir kez (tekrar 200). */
export async function reportQuestion(pool, viewer, id, input) {
  if (!REPORT_REASONS.includes(input?.reason)) throw new BadRequest('bad_input');
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 300) || null : null;
  const { rows: [question] } = await pool.query(
    "SELECT id FROM questions WHERE id = $1 AND recipient_id = $2 AND status <> 'removed'", [id, viewer]);
  if (!question) throw new HttpError(404, 'question_not_found');
  const { rowCount } = await pool.query(
    `INSERT INTO question_reports (question_id, reporter_id, reason, note) VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING`, [id, viewer, input.reason, note]);
  return { created: rowCount === 1 };
}
