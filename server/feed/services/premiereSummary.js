// Prömiyer özeti (PremiereSummary, docs/V4-FAZ4-PLANI.md §4 "Özet"). Yalnız yazar görür.
// Oda açıkken canlı hesaplanır; kapanışta `premieres.summary`'ye dondurulur
// (services/premiereClose.js) ve sonra hep o döner. Kişiler kimlik olarak saklanır,
// okurken bugünkü profille doldurulur (hesabı silinen listeden düşer).
// İstemcinin ayrıca okuduğu: bölüm yorum sayısı ve paragraf sayaçları (Firestore
// chapterStats), anket (GET /v1/chapters/:id/poll).
import { userRef } from '../lib/serialize.js';
import { HttpError } from './createPost.js';
import { enterRoom } from './premieres.js';

const AVATARS = 5;

/** Postgres'ten özet sayıları (saf veri; JSON'a yazılabilir). */
export async function computeSummary(db, premiere) {
  const chapterId = premiere.chapter_id;
  const [{ rows: [finish] }, { rows: [chat] }, { rows: [came] }, { rows: top }, { rows: first }] = await Promise.all([
    db.query(`SELECT count(*) AS n FROM chapter_finishes
               WHERE chapter_id = $1 AND first_finished_at < $2 AND user_id <> $3`,
    [chapterId, premiere.ends_at, premiere.author_id]),
    db.query(`SELECT count(*) AS messages, count(DISTINCT user_id) AS chatters FROM premiere_messages
               WHERE chapter_id = $1 AND deleted_at IS NULL`, [chapterId]),
    db.query(`SELECT count(*) AS n FROM premiere_reminded r
                JOIN chapter_finishes f ON f.chapter_id = r.chapter_id AND f.user_id = r.user_id
               WHERE r.chapter_id = $1`, [chapterId]),
    db.query(`SELECT paragraph_key, count(*) AS n FROM premiere_messages
               WHERE chapter_id = $1 AND deleted_at IS NULL AND paragraph_key IS NOT NULL
               GROUP BY paragraph_key ORDER BY count(*) DESC, paragraph_key LIMIT 1`, [chapterId]),
    db.query(`SELECT user_id, rank FROM premiere_first_readers WHERE chapter_id = $1 ORDER BY rank`, [chapterId]),
  ]);
  return {
    finishedInWindow: finish.n,
    messages: chat.messages,
    chatters: chat.chatters,
    reminded: premiere.reminded,
    remindedCame: came.n,
    topParagraph: top[0] ? { paragraphKey: top[0].paragraph_key, messages: top[0].n } : null,
    firstReaders: { count: first.length, userIds: first.slice(0, AVATARS).map(row => row.user_id) },
  };
}

async function hydrate(db, summary) {
  const ids = summary.firstReaders.userIds;
  const { rows } = ids.length
    ? await db.query('SELECT id, username, display_name, profile_image FROM users WHERE id = ANY ($1)', [ids])
    : { rows: [] };
  const byId = new Map(rows.map(row => [row.id, row]));
  const users = ids.filter(id => byId.has(id)).map(id => {
    const row = byId.get(id);
    return userRef(row.id, row.username, row.display_name, row.profile_image);
  });
  return { ...summary, firstReaders: { count: summary.firstReaders.count, users } };
}

export async function summaryView(pool, viewer, chapterId) {
  const { premiere, isAuthor, state } = await enterRoom(pool, viewer, chapterId);
  if (!isAuthor) throw new HttpError(403, 'not_author');
  const summary = premiere.summary ?? await computeSummary(pool, premiere);
  return {
    chapterId,
    storyId: premiere.story_id,
    state,
    final: Boolean(premiere.summary),
    startsAt: premiere.starts_at.toISOString(),
    endsAt: premiere.ends_at.toISOString(),
    ...(await hydrate(pool, summary)),
  };
}
