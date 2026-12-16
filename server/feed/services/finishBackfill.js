// Sadık Okur geçmişi: okuma ilerlemesinden bir kerelik TAHMİNİ bölüm bitişi dolumu
// (v4 Faz 4, PR 4.11; karar §12-5). Betik: scripts/backfill-finishes.js.
//
// Kaynak: users/{uid}/readingProgress/{storyId} = { chapterIndex (0 tabanlı), chapterId?,
// scrollRatio, updatedAt }. Tahmin: okurun durduğu bölümden ÖNCEKİ bütün yayındaki bölümler
// bitmiş sayılır; durduğu bölümde %90'ı geçtiyse o da. Kalıcı kimlik (`chapterId`) yayındaki
// listede varsa sıra ondan, yoksa `chapterIndex`'ten. Zaman: ilerlemenin `updatedAt`'i.
// Yeniden okuma bilinmez (finish_count 1). Yazar, aynada olmayan hikâye/kullanıcı atlanır.
//
// Tekrar çalıştırılabilir: var olan (gerçek ya da önceki dolum) satıra dokunulmaz
// (ON CONFLICT DO NOTHING). Yazan koşu gecelik işin sonraki turunu bildirimsiz yapar
// (loyal_job_state.silent_next) ki tahmini geçmiş "Sadık Okur oldun" fırtınası çıkarmasın.
import { withTransaction } from '../db.js';

const FINISHED_RATIO = 0.9;

const toDate = value => (typeof value?.toDate === 'function' ? value.toDate()
  : value instanceof Date ? value : null);

/** Tek ilerleme kaydından bitmiş sayılan bölüm kimlikleri (saf). */
export function estimateFinishedChapters(progress, chapterIds) {
  if (!Array.isArray(chapterIds) || !chapterIds.length) return [];
  const byId = typeof progress.chapterId === 'string' ? chapterIds.indexOf(progress.chapterId) : -1;
  const raw = Number.isInteger(progress.chapterIndex) ? progress.chapterIndex : 0;
  const index = byId >= 0 ? byId : Math.min(Math.max(raw, 0), chapterIds.length - 1);
  const done = Number(progress.scrollRatio) >= FINISHED_RATIO ? index + 1 : index;
  return chapterIds.slice(0, done);
}

/**
 * İlerleme dokümanları → yazılacak satırlar. `progress`: { userId, storyId, data } dizisi.
 * Dönen: { rows: [{ story_id, chapter_id, user_id, at }], skipped: { neden: sayı } }.
 */
export async function planBackfill(pool, progress) {
  const storyIds = [...new Set(progress.map(item => item.storyId))];
  const userIds = [...new Set(progress.map(item => item.userId))];
  const { rows: stories } = await pool.query(
    'SELECT id, author_id, chapter_ids FROM stories WHERE id = ANY ($1)', [storyIds]);
  const { rows: users } = await pool.query('SELECT id FROM users WHERE id = ANY ($1)', [userIds]);
  const storyMap = new Map(stories.map(story => [story.id, story]));
  const known = new Set(users.map(user => user.id));
  const skipped = { story: 0, user: 0, author: 0, empty: 0 };
  const rows = [];
  for (const { userId, storyId, data } of progress) {
    const story = storyMap.get(storyId);
    if (!story) { skipped.story += 1; continue; }
    if (!known.has(userId)) { skipped.user += 1; continue; }
    if (story.author_id === userId) { skipped.author += 1; continue; }
    const chapters = estimateFinishedChapters(data, story.chapter_ids);
    if (!chapters.length) { skipped.empty += 1; continue; }
    const at = toDate(data.updatedAt) ?? new Date();
    for (const chapterId of chapters) rows.push({ story_id: storyId, chapter_id: chapterId, user_id: userId, at });
  }
  return { rows, skipped };
}

const columns = rows => [rows.map(r => r.story_id), rows.map(r => r.chapter_id), rows.map(r => r.user_id),
  rows.map(r => r.at)];

/** Kaç satır gerçekten yeni (var olanlar sayılmaz): kuru çalıştırma raporu. */
export async function countNew(pool, rows) {
  const { rows: [result] } = await pool.query(
    `SELECT count(*) AS rows, count(DISTINCT k.s) AS stories, count(DISTINCT k.u) AS users
       FROM unnest($1::text[], $2::text[], $3::text[]) AS k(s, c, u)
      WHERE NOT EXISTS (SELECT 1 FROM chapter_finishes f WHERE f.chapter_id = k.c AND f.user_id = k.u)`,
    columns(rows).slice(0, 3));
  return result;
}

/** Yazar; eklenen satır sayısı. Sonraki gecelik tur bildirimsiz. */
export async function applyBackfill(pool, rows) {
  return withTransaction(pool, async tx => {
    const { rowCount } = await tx.query(
      `INSERT INTO chapter_finishes (story_id, chapter_id, user_id, first_finished_at, last_finished_at)
       SELECT s, c, u, at, at FROM unnest($1::text[], $2::text[], $3::text[], $4::timestamptz[]) AS k(s, c, u, at)
       ON CONFLICT (chapter_id, user_id) DO NOTHING`, columns(rows));
    if (rowCount) await tx.query('UPDATE loyal_job_state SET silent_next = true WHERE id = 1');
    return rowCount;
  });
}
