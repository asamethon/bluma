// Yazara Sor: soru kutusu ayarı, kutunun görünümü ve soru gönderme (PR 4.10; plan §5).
//   boxView        GET /users/:id/question-box (misafir de): kapalıysa yalnız { open: false }
//   getSettings    GET /me/question-settings; satır yoksa varsayılan (karar §12-10)
//   putSettings    PUT /me/question-settings (kısmi)
//   askQuestion    POST /users/:id/questions
// Kutu kapalı = ayar kapalı, iki yönlü engel, gizli hesabı takip etmiyorsun ya da "yalnız
// takipçiler" açık ve takip etmiyorsun. Engel, kapalı kutudan ayırt edilmez (questions_closed).
import { withTransaction } from '../db.js';
import { BadRequest } from '../lib/cursor.js';
import { allowedRecipient } from '../lib/noticeAllowlist.js';
import { questionReceivedNotice } from '../lib/questionNotices.js';
import { follows, notBlocked } from '../lib/visibility.js';
import { HttpError } from './createPost.js';

const QUESTION_MAX = 300;
const PER_RECIPIENT_DAY = 5;
const PER_ASKER_DAY = 20;
const LINK_RE = /(https?:\/\/|www\.)\S+|\b[\p{L}\p{N}-]+\.(com|net|org|io|me|ly|co|tr|xyz|link)\b/iu;

/** Kutu durumu (alıcı, izleyici). Varsayılan açıklık: yayında en az bir hikâye. */
async function boxState(db, recipient, viewer) {
  const { rows: [row] } = await db.query(
    `SELECT u.id IS NOT NULL AS exists, s.user_id IS NULL AS is_default,
            COALESCE(s.enabled, EXISTS (SELECT 1 FROM stories st WHERE st.author_id = $1 AND NOT st.is_hidden)) AS enabled,
            COALESCE(s.allow_anonymous, false) AS allow_anonymous,
            COALESCE(s.followers_only, false) AS followers_only,
            COALESCE(u.private_account, false) AS private_account,
            ($2::text IS NOT NULL AND NOT ${notBlocked('$1::text', '$2::text')}) AS blocked,
            ($2::text IS NOT NULL AND ${follows('$1::text', '$2::text')}) AS following
       FROM (SELECT $1::text AS id) r
       LEFT JOIN users u ON u.id = r.id
       LEFT JOIN question_settings s ON s.user_id = r.id`, [recipient, viewer]);
  return row;
}

/** İzleyici bu kutuya soru sorabilir mi; değilse hata kodu. */
function closedReason(state, recipient, viewer) {
  if (!state.exists) return 'user_not_found';
  if (recipient === viewer || !state.enabled || state.blocked) return 'questions_closed';
  if (state.private_account && !state.following) return 'questions_closed';
  if (state.followers_only && !state.following) return 'followers_only';
  return null;
}

export async function boxView(db, viewer, recipient) {
  const state = await boxState(db, recipient, viewer);
  if (closedReason(state, recipient, viewer)) return { open: false };
  const { rows: [row] } = await db.query(
    "SELECT count(*) AS n FROM questions WHERE recipient_id = $1 AND status = 'answered'", [recipient]);
  return { open: true, allowAnonymous: state.allow_anonymous, followersOnly: state.followers_only, answered: row.n };
}

const settingsView = state => ({
  enabled: state.enabled, allowAnonymous: state.allow_anonymous, followersOnly: state.followers_only,
  isDefault: state.is_default,
});

export async function getSettings(db, viewer) {
  return settingsView(await boxState(db, viewer, null));
}

export async function putSettings(db, viewer, input) {
  const keys = ['enabled', 'allowAnonymous', 'followersOnly'];
  if (!input || typeof input !== 'object' || !keys.some(key => key in input)
    || keys.some(key => key in input && typeof input[key] !== 'boolean')) throw new BadRequest('bad_input');
  const current = settingsView(await boxState(db, viewer, null));
  const next = { ...current, ...Object.fromEntries(keys.filter(key => key in input).map(key => [key, input[key]])) };
  await db.query(
    `INSERT INTO question_settings (user_id, enabled, allow_anonymous, followers_only) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET enabled = $2, allow_anonymous = $3, followers_only = $4, updated_at = now()`,
    [viewer, next.enabled, next.allowAnonymous, next.followersOnly]);
  return { ...next, isDefault: false };
}

/** Gövde: kırpılmış 1-300 karakter (kod noktası), bağlantı yok; anonymous boolean. */
export function parseQuestion(input) {
  if (typeof input?.body !== 'string') throw new BadRequest('bad_input');
  if (input.anonymous !== undefined && typeof input.anonymous !== 'boolean') throw new BadRequest('bad_input');
  const body = input.body.trim();
  if (!body) throw new BadRequest('empty_body');
  if (Array.from(body).length > QUESTION_MAX) throw new BadRequest('too_long');
  if (LINK_RE.test(body)) throw new BadRequest('links_not_allowed');
  return { body, anonymous: input.anonymous === true };
}

/** `noticeAllowlist` (PR 4.12c): alıcı listede değilse soru yazılır, bildirimi atlanır (bekletilmez). */
export async function askQuestion(pool, notifier, viewer, recipient, input, { noticeAllowlist = null } = {}) {
  const { question, notice } = await withTransaction(pool, async tx => {
    // Aynı soranın eşzamanlı istekleri sırayla sayılsın (günlük sınır).
    await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`ask:${viewer}`]);
    const state = await boxState(tx, recipient, viewer);
    const reason = closedReason(state, recipient, viewer);
    if (reason) throw new HttpError(reason === 'user_not_found' ? 404 : 403, reason);
    if (input.anonymous && !state.allow_anonymous) throw new HttpError(403, 'anonymous_disabled');
    const { rows: [usage] } = await tx.query(
      `SELECT count(*) FILTER (WHERE recipient_id = $2) AS to_recipient, count(*) AS total,
              bool_or(recipient_id = $2 AND body = $3) AS duplicate
         FROM questions WHERE asker_id = $1 AND created_at > now() - interval '1 day'`, [viewer, recipient, input.body]);
    if (usage.duplicate) throw new HttpError(409, 'duplicate_question');
    if (usage.to_recipient >= PER_RECIPIENT_DAY || usage.total >= PER_ASKER_DAY) throw new HttpError(429, 'rate_limited');
    const { rows: [row] } = await tx.query(
      `INSERT INTO questions (recipient_id, asker_id, anonymous, body) VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`, [recipient, viewer, input.anonymous, input.body]);
    const { rows: [today] } = await tx.query(
      `SELECT count(*) AS n FROM questions WHERE recipient_id = $1
          AND created_at >= (date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul')`,
      [recipient]);
    const { rows: [asker] } = input.anonymous ? { rows: [null] }
      : await tx.query('SELECT display_name, username FROM users WHERE id = $1', [viewer]);
    return {
      question: { id: String(row.id), anonymous: input.anonymous, createdAt: row.created_at.toISOString() },
      notice: questionReceivedNotice({ questionId: row.id, recipientId: recipient, nthToday: today.n,
        askerName: asker ? asker.display_name || asker.username || null : null }),
    };
  });
  // Bildirim yanıtı bekletmez; yazılamazsa soru geçerli kalır.
  if (!allowedRecipient(noticeAllowlist, recipient)) return { question };
  notifier.questionNotices([notice])
    .catch(error => console.error('[questions] bildirim yazılamadı:', error.message));
  return { question };
}
