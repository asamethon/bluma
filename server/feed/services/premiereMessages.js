// Prömiyer odası uçlarının işi (v4 Faz 4, PR 4.8; sözleşme docs/AKIS-API.md "Prömiyer").
//   roomView       GET oda: durum (open · locked · closed), saatler, burada sayısı, mesaj sayısı
//   listMessages   ilk açılışta son 50, sonra `after` ile yenileri (+ az önce silinenlerin kimliği)
//   postMessage    yalnız oda açıkken ve bölümü bitirmiş okur ya da yazar
//   deleteMessage  sahibi ya da yazar, yalnız oda açıkken (silinen yorumlara taşınmaz, karar §12-4)
//   reportMessage  premiere_reports (başkasının mesajı)
// Okurlar arası engel listede süzülür; yazarla engelli okur odaya hiç giremez (premieres.js).
import { BadRequest } from '../lib/cursor.js';
import { userRef } from '../lib/serialize.js';
import { notBlocked } from '../lib/visibility.js';
import { HttpError } from './createPost.js';
import { enterRoom, enterUnlocked } from './premieres.js';
import { REPORT_REASONS } from './safety.js';

const FIRST_PAGE = 50;
const NEXT_PAGE = 100;
// Oda açıkken giriş alanının üstündeki sabit uyarı (istemci i18n anahtarı; karar §12-4).
const MOVE_NOTICE_KEY = 'reader.premiere.moveNotice';

const iso = date => date?.toISOString() ?? null;

async function messageCount(db, chapterId) {
  const { rows: [row] } = await db.query(
    'SELECT count(*) AS n FROM premiere_messages WHERE chapter_id = $1 AND deleted_at IS NULL', [chapterId]);
  return row.n;
}

export async function roomView(pool, viewer, chapterId, counter) {
  const room = await enterRoom(pool, viewer, chapterId);
  const { premiere } = room;
  const { rows: [rank] } = await pool.query(
    'SELECT rank FROM premiere_first_readers WHERE chapter_id = $1 AND user_id = $2', [chapterId, viewer]);
  const state = room.finished ? room.state : 'locked';
  return {
    chapterId,
    storyId: premiere.story_id,
    state,
    closed: room.state === 'closed',
    startsAt: iso(premiere.starts_at),
    endsAt: iso(premiere.ends_at),
    inRoom: counter.count(chapterId),
    messageCount: await messageCount(pool, chapterId),
    isAuthor: room.isAuthor,
    firstReaderRank: rank?.rank ?? null,
    moveNoticeKey: room.state === 'open' ? MOVE_NOTICE_KEY : null,
    moved: Boolean(premiere.moved_at),
    now: new Date().toISOString(),
  };
}

function toMessage(row, viewer) {
  return {
    id: String(row.id),
    user: userRef(row.user_id, row.username, row.display_name, row.profile_image),
    body: row.body,
    quoteText: row.quote_text,
    paragraphKey: row.paragraph_key,
    createdAt: row.created_at.toISOString(),
    isAuthor: row.user_id === row.author_id,
    isLoyalReader: row.loyal,
    mine: row.user_id === viewer,
  };
}

const MESSAGE_SELECT = `SELECT m.id, m.user_id, m.body, m.quote_text, m.paragraph_key, m.created_at,
         u.username, u.display_name, u.profile_image, p.author_id,
         EXISTS (SELECT 1 FROM loyal_readers l WHERE l.story_id = p.story_id AND l.user_id = m.user_id) AS loyal
    FROM premiere_messages m
    JOIN premieres p ON p.chapter_id = m.chapter_id
    LEFT JOIN users u ON u.id = m.user_id`;

const cursorParam = value => {
  if (value === undefined || value === '') return null;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 0) throw new BadRequest('bad_cursor');
  return id;
};

export async function listMessages(pool, viewer, chapterId, rawAfter, counter) {
  const room = await enterUnlocked(pool, viewer, chapterId);
  const after = cursorParam(rawAfter);
  counter.seen(chapterId, viewer);
  const visible = `m.chapter_id = $1 AND m.deleted_at IS NULL AND ${notBlocked('m.user_id', '$2')}`;
  const { rows } = after === null
    ? await pool.query(`SELECT * FROM (${MESSAGE_SELECT} WHERE ${visible} ORDER BY m.id DESC LIMIT ${FIRST_PAGE}) t
        ORDER BY id`, [chapterId, viewer])
    : await pool.query(`${MESSAGE_SELECT} WHERE ${visible} AND m.id > $3 ORDER BY m.id LIMIT ${NEXT_PAGE}`,
      [chapterId, viewer, after]);
  let removedIds = [];
  if (after !== null) {
    const { rows: removed } = await pool.query(
      `SELECT id FROM premiere_messages WHERE chapter_id = $1 AND id <= $2
          AND deleted_at > now() - interval '5 minutes' ORDER BY id DESC LIMIT 100`, [chapterId, after]);
    removedIds = removed.map(row => String(row.id));
  }
  return {
    messages: rows.map(row => toMessage(row, viewer)),
    removedIds,
    state: room.state,
    inRoom: counter.count(chapterId),
    messageCount: await messageCount(pool, chapterId),
  };
}

/** { body, quoteText?, paragraphKey? } → temiz alanlar ya da 400. */
export function parseMessage(input) {
  const text = (value, max) => {
    if (value == null) return null;
    if (typeof value !== 'string' || value.length > max * 2) throw new BadRequest('bad_input');
    const trimmed = value.trim();
    if ([...trimmed].length > max) throw new BadRequest('too_long');
    return trimmed || null;
  };
  const body = text(input?.body, 500);
  if (!body) throw new BadRequest('empty_body');
  const paragraphKey = input?.paragraphKey == null ? null : String(input.paragraphKey);
  if (paragraphKey !== null && !/^[A-Za-z0-9_-]{1,24}$/.test(paragraphKey)) throw new BadRequest('bad_paragraph');
  return { body, quoteText: text(input?.quoteText, 300), paragraphKey };
}

export async function postMessage(pool, viewer, chapterId, message, counter) {
  const room = await enterUnlocked(pool, viewer, chapterId);
  if (room.state !== 'open') throw new HttpError(409, 'room_closed');
  // Zaman koşulu INSERT'in içinde: kapanış anına denk gelen istek de reddedilir.
  const { rows: [row] } = await pool.query(
    `INSERT INTO premiere_messages (chapter_id, user_id, body, quote_text, paragraph_key)
     SELECT $1, $2, $3, $4, $5 FROM premieres
      WHERE chapter_id = $1 AND closed_at IS NULL AND ends_at > now()
     RETURNING id`, [chapterId, viewer, message.body, message.quoteText, message.paragraphKey]);
  if (!row) throw new HttpError(409, 'room_closed');
  counter.seen(chapterId, viewer);
  const { rows: [full] } = await pool.query(`${MESSAGE_SELECT} WHERE m.id = $1`, [row.id]);
  return { message: toMessage(full, viewer) };
}

async function roomMessage(db, chapterId, messageId) {
  const id = cursorParam(messageId);
  const { rows: [message] } = await db.query(
    'SELECT id, user_id FROM premiere_messages WHERE id = $1 AND chapter_id = $2 AND deleted_at IS NULL',
    [id, chapterId]);
  if (!message) throw new HttpError(404, 'message_not_found');
  return message;
}

export async function deleteMessage(pool, viewer, chapterId, messageId) {
  const room = await enterRoom(pool, viewer, chapterId);
  const message = await roomMessage(pool, chapterId, messageId);
  if (message.user_id !== viewer && !room.isAuthor) throw new HttpError(403, 'not_allowed');
  const { rowCount } = await pool.query(
    `UPDATE premiere_messages m SET deleted_at = now() FROM premieres p
      WHERE m.id = $1 AND p.chapter_id = m.chapter_id AND p.closed_at IS NULL AND p.ends_at > now()
        AND m.deleted_at IS NULL`, [message.id]);
  if (!rowCount) throw new HttpError(409, 'room_closed');
}

export async function reportMessage(pool, viewer, chapterId, messageId, input) {
  await enterUnlocked(pool, viewer, chapterId);
  const message = await roomMessage(pool, chapterId, messageId);
  if (!REPORT_REASONS.includes(input?.reason)) throw new BadRequest('bad_input');
  if (message.user_id === viewer) throw new BadRequest('cannot_report_self');
  const { rowCount } = await pool.query(
    `INSERT INTO premiere_reports (message_id, reporter_id, reason) VALUES ($1, $2, $3)
     ON CONFLICT (message_id, reporter_id) DO NOTHING`, [message.id, viewer, input.reason]);
  return { created: rowCount === 1 };
}
