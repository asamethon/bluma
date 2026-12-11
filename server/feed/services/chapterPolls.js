// Bölüm anketi (v4 Faz 3, docs/V4-FAZ3-PLANI.md §7). Tek oy kuralı sunucuda:
// kişi başına bir oy, değiştirilemez. Anket sonraki bölüm yayınlanınca
// (sync/events.js) ya da en geç 30 gün sonra (jobs.js) kapanır.
// Faz 4: `revealNext` ("Sonucu sonraki bölümde açıkla", varsayılan açık) açıksa oy veren
// otomatik "Haber ver" listesine girer. Bölüm yayındaysa (`chapter_ids` içinde) anket
// değiştirilemez: 409 poll_locked (editör seçenekleri ve soruyu kilitli gösterir).
import { withTransaction } from '../db.js';
import { BadRequest } from '../lib/cursor.js';
import { HttpError } from './createPost.js';
import { readableStory } from './readerAccess.js';

export const POLL_LIFETIME = "interval '30 days'";

const cleanText = (value, max) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '').slice(0, max);

/** PUT gövdesi: { storyId, question, options: 2-4 metin, revealNext?: boolean (varsayılan true) }. */
export function parsePoll(body) {
  const storyId = cleanText(body?.storyId, 128);
  const question = cleanText(body?.question, 200);
  const options = Array.isArray(body?.options) ? body.options.map(option => cleanText(option, 80)) : [];
  if (!storyId || !question) throw new BadRequest('bad_input');
  if (options.length < 2 || options.length > 4 || options.some(option => !option)) throw new BadRequest('bad_options');
  if (new Set(options.map(option => option.toLocaleLowerCase('tr'))).size !== options.length) {
    throw new BadRequest('bad_options');
  }
  if (body.revealNext !== undefined && typeof body.revealNext !== 'boolean') throw new BadRequest('bad_input');
  return { storyId, question, options, revealNext: body.revealNext !== false };
}

async function pollRow(db, chapterId) {
  const { rows: [poll] } = await db.query(
    `SELECT chapter_id, story_id, author_id, question, options, reveal_next,
            (closed_at IS NOT NULL OR created_at < now() - ${POLL_LIFETIME}) AS closed
       FROM chapter_polls WHERE chapter_id = $1`, [chapterId]);
  return poll ?? null;
}

/** İzleyicinin gördüğü anket. Oy vermeden (ve anket açıkken) sayılar dönmez. */
async function pollView(db, poll, viewer) {
  const [{ rows: counts }, { rows: mine }, { rows: watching }] = await Promise.all([
    db.query('SELECT option, count(*) AS votes FROM chapter_poll_votes WHERE chapter_id = $1 GROUP BY option',
      [poll.chapter_id]),
    db.query('SELECT option FROM chapter_poll_votes WHERE chapter_id = $1 AND user_id = $2', [poll.chapter_id, viewer]),
    db.query(`SELECT 1 FROM chapter_watchers WHERE chapter_id = $1 AND user_id = $2 AND reason = 'poll_result'`,
      [poll.chapter_id, viewer]),
  ]);
  const votes = new Map(counts.map(row => [row.option, row.votes]));
  const myVote = mine[0]?.option ?? null;
  const showVotes = myVote !== null || poll.closed || poll.author_id === viewer;
  return {
    question: poll.question,
    options: poll.options.map((label, index) => (showVotes ? { label, votes: votes.get(index) ?? 0 } : { label })),
    totalVotes: counts.reduce((sum, row) => sum + row.votes, 0),
    closed: poll.closed,
    revealNext: poll.reveal_next,
    myVote,
    notify: watching.length > 0,
  };
}

/** Anket, hikâyesi okunabiliyorsa; yoksa 404. `storyId` istemcinin bildiği hikâye. */
async function visiblePoll(db, viewer, chapterId, storyId) {
  const poll = await pollRow(db, chapterId);
  if (!poll || (storyId && poll.story_id !== storyId)) throw new HttpError(404, 'poll_not_found');
  if (!(await readableStory(db, poll.story_id, viewer))) throw new HttpError(404, 'poll_not_found');
  return poll;
}

export async function getPoll(pool, viewer, chapterId, storyId) {
  return pollView(pool, await visiblePoll(pool, viewer, chapterId, storyId), viewer);
}

export async function votePoll(pool, viewer, chapterId, option) {
  return withTransaction(pool, async tx => {
    const poll = await visiblePoll(tx, viewer, chapterId, null);
    if (poll.closed) throw new HttpError(409, 'poll_closed');
    if (option >= poll.options.length) throw new BadRequest('bad_option');
    const { rowCount } = await tx.query(
      'INSERT INTO chapter_poll_votes (chapter_id, user_id, option) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
      [chapterId, viewer, option]);
    if (!rowCount) throw new HttpError(409, 'already_voted');
    if (poll.reveal_next) {
      await tx.query(
        `INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ($1, $2, $3, 'poll_result')
         ON CONFLICT DO NOTHING`, [poll.story_id, chapterId, viewer]);
    }
    return pollView(tx, poll, viewer);
  });
}

/** "Haber ver": anket kapanınca tek bildirim. Kapalı ankette 409. */
export async function setPollNotify(pool, viewer, chapterId, on) {
  const poll = await visiblePoll(pool, viewer, chapterId, null);
  if (on) {
    if (poll.closed) throw new HttpError(409, 'poll_closed');
    await pool.query(
      `INSERT INTO chapter_watchers (story_id, chapter_id, user_id, reason) VALUES ($1, $2, $3, 'poll_result')
       ON CONFLICT DO NOTHING`, [poll.story_id, chapterId, viewer]);
  } else {
    await pool.query(`DELETE FROM chapter_watchers WHERE chapter_id = $1 AND user_id = $2 AND reason = 'poll_result'`,
      [chapterId, viewer]);
  }
  return { notify: on };
}

/** Yazar (Faz 4 editörü): oluştur ya da oy gelmemişse düzenle. */
export async function putPoll(pool, viewer, chapterId, input) {
  return withTransaction(pool, async tx => {
    const { rows: [story] } = await tx.query('SELECT author_id, chapter_ids FROM stories WHERE id = $1', [input.storyId]);
    if (!story) throw new HttpError(404, 'story_not_found');
    if (story.author_id !== viewer) throw new HttpError(403, 'not_owner');
    if (story.chapter_ids.includes(chapterId)) throw new HttpError(409, 'poll_locked');
    const existing = await pollRow(tx, chapterId);
    if (existing && existing.story_id !== input.storyId) throw new HttpError(409, 'chapter_conflict');
    if (existing) {
      const { rowCount: votes } = await tx.query('SELECT 1 FROM chapter_poll_votes WHERE chapter_id = $1 LIMIT 1',
        [chapterId]);
      if (votes) throw new HttpError(409, 'poll_has_votes');
    }
    await tx.query(
      `INSERT INTO chapter_polls (chapter_id, story_id, author_id, question, options, reveal_next)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (chapter_id) DO UPDATE SET question = EXCLUDED.question, options = EXCLUDED.options,
         reveal_next = EXCLUDED.reveal_next`,
      [chapterId, input.storyId, viewer, input.question, input.options, input.revealNext]);
    return pollView(tx, await pollRow(tx, chapterId), viewer);
  });
}

export async function deletePoll(pool, viewer, chapterId) {
  const { rowCount } = await pool.query('DELETE FROM chapter_polls WHERE chapter_id = $1 AND author_id = $2',
    [chapterId, viewer]);
  if (!rowCount) throw new HttpError(404, 'poll_not_found');
  await pool.query(`DELETE FROM chapter_watchers WHERE chapter_id = $1 AND reason = 'poll_result'`, [chapterId]);
}
