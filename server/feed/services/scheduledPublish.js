// Planlı yayın (v4 Faz 4, docs/V4-FAZ4-PLANI.md §3): API sürecinin dakikalık işi.
//
// Kuyruk hikâye aynasıdır (next_chapter_id/at); asıl karar Firestore transaction'ında
// verilir (services/scheduledChapterWrite.js). Her denemenin sonucu `scheduled_releases`'a:
//   published  bir daha seçilmez
//   skipped    plan değişti/iptal edildi; aynı plan (aynı zaman) 5 dk seçilmez (ayna gecikmesi)
//   failed     her turda yeniden denenir; MAX_ATTEMPTS'ta yazara `schedule_failed` bildirimi
//              ve günlükte ALARM, sonra durur. Yazar zamanı değiştirirse sayaç sıfırlanır.
// `scheduledPublish` bayrağı kapalıyken hiçbir şey yayınlanmaz (acil kapatma: jobs.js).
// Bildirim await edilmez; hata günlüğe düşer. Günlüğe kullanıcı kimliği yazılmaz.
// Yazarın "Şimdi yayınla"sı da aynı transaction ve duyurudan geçer (publishScheduledNow): Hatırlat
// diyene tek chapter_reminder, susturana hiçbir şey; istemci o yolda kendi duyurusunu yapmaz.
import { announceScheduledChapter } from './chapterAnnounce.js';
import { HttpError } from './createPost.js';
import { readerNotice } from './readerNotices.js';
import { NotAuthor, PermanentFailure, publishScheduledChapter } from './scheduledChapterWrite.js';

const MAX_ATTEMPTS = 3;
const BATCH = 20;

/** Aynı plan: kayıttaki zaman aynadakiyle aynı (JS Date ms'ye indiği için ms'de karşılaştırılır). */
const SAME_PLAN = `date_trunc('milliseconds', r.publish_at) = date_trunc('milliseconds', s.next_chapter_at)`;

/** Kuyruk koşulu: plan zamanı geldi ve bu plan için son kayıt "bekle" demiyor. */
const DUE = `s.next_chapter_id IS NOT NULL AND s.next_chapter_at <= now() AND NOT s.is_hidden
  AND NOT EXISTS (SELECT 1 FROM scheduled_releases r WHERE r.chapter_id = s.next_chapter_id AND (
    r.status = 'published'
    OR (${SAME_PLAN} AND r.status = 'failed' AND r.attempts >= ${MAX_ATTEMPTS})
    OR (${SAME_PLAN} AND r.status = 'skipped' AND r.done_at > now() - interval '5 minutes')))`;

async function dueChapters(pool, limit = BATCH) {
  const { rows } = await pool.query(
    `SELECT s.id AS story_id, s.next_chapter_id AS chapter_id, s.next_chapter_at AS publish_at,
            s.next_chapter_premiere AS premiere
       FROM stories s WHERE ${DUE} ORDER BY s.next_chapter_at LIMIT $1`, [limit]);
  return rows;
}

/** /health: 10 dakikadan uzun süredir bekleyen ve kalıcı olarak başarısız planlar. */
export async function scheduledHealth(pool) {
  const { rows: [row] } = await pool.query(
    `SELECT count(*) FILTER (WHERE ${DUE} AND s.next_chapter_at < now() - interval '10 minutes') AS overdue,
            count(*) FILTER (WHERE s.next_chapter_at <= now() AND EXISTS (
              SELECT 1 FROM scheduled_releases r WHERE r.chapter_id = s.next_chapter_id
                AND ${SAME_PLAN} AND r.status = 'failed' AND r.attempts >= ${MAX_ATTEMPTS})) AS failed
       FROM stories s WHERE s.next_chapter_id IS NOT NULL`);
  return { overdue: row.overdue, failed: row.failed };
}

/** Günlük satırı; başarısızlıkta deneme sayısı aynı plan için artar. Dönen: attempts. */
async function record(pool, item, status, detail) {
  const { rows: [row] } = await pool.query(
    `INSERT INTO scheduled_releases (chapter_id, story_id, publish_at, premiere, status, detail)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (chapter_id) DO UPDATE SET story_id = EXCLUDED.story_id, publish_at = EXCLUDED.publish_at,
       premiere = EXCLUDED.premiere, status = EXCLUDED.status, detail = EXCLUDED.detail, done_at = now(),
       attempts = CASE WHEN EXCLUDED.status = 'failed' AND scheduled_releases.status = 'failed'
                        AND scheduled_releases.publish_at = EXCLUDED.publish_at
                       THEN scheduled_releases.attempts + 1 ELSE 1 END
     RETURNING attempts`,
    [item.chapter_id, item.story_id, item.publish_at, item.premiere, status, detail ?? null]);
  return row.attempts;
}

/** Yazara tek "yayınlanamadı" bildirimi (plan zamanı kimliğe girer: yeniden planlanırsa yenisi). */
async function notifyFailure(pool, notifier, item, attempts) {
  const { rows: [story] } = await pool.query(
    'SELECT author_id, title FROM stories WHERE id = $1', [item.story_id]);
  console.error(`[ALARM] planlı yayın ${attempts} denemede başarısız: hikâye ${item.story_id}, bölüm ${item.chapter_id}`);
  if (!story) return;
  const key = `${item.chapter_id}-${Math.floor(item.publish_at.getTime() / 1000)}`;
  const notice = readerNotice({ userId: story.author_id, authorId: story.author_id, type: 'schedule_failed',
    storyId: item.story_id, chapterId: item.chapter_id, story: story.title, key });
  notifier.readerNotices([notice]).catch(error => console.error('[schedule] bildirim yazılamadı:', error.message));
}

/** Hatırlat diyenler yayında chapter_reminder alır (sync → releaseChapter); duyurudan çıkarılmaları
 * için yayından ÖNCE okunur (sync satırları siler). */
async function remindedUsers(pool, chapterId) {
  const { rows } = await pool.query(
    `SELECT user_id FROM chapter_watchers WHERE chapter_id = $1 AND reason = 'reminder'`, [chapterId]);
  return rows.map(row => row.user_id);
}

/**
 * Dakikalık iş ile "Şimdi yayınla"nın ortak yolu: transaction (scheduledChapterWrite.js), yayınlandıysa
 * `scheduled_releases` kaydı ve sunucu duyurusu (await edilmez). Transaction hatası fırlatılır.
 * options: publishScheduledChapter'a giden { immediate, authorId }.
 */
async function publishAndAnnounce(context, storyId, chapterId, options = {}) {
  const { pool, firestore } = context;
  const reminded = await remindedUsers(pool, chapterId);
  const result = await publishScheduledChapter(firestore, storyId, chapterId, options);
  if (result.status !== 'published') return result;
  await record(pool, { chapter_id: chapterId, story_id: storyId, publish_at: result.publishAt,
    premiere: result.premiere }, 'published');
  console.log(`[schedule] ${storyId}/${chapterId} yayında (bölüm ${result.number}${result.premiere ? ', prömiyer' : ''})`);
  void announceScheduledChapter(context, {
    storyId, chapterId, authorId: result.authorId, storyTitle: result.storyTitle,
    chapterNumber: result.number, exclude: reminded,
    premiere: result.premiere && context.flags?.premiere === true,
  }).catch(error => console.error('[schedule] duyuru yazılamadı:', error.message));
  return result;
}

async function publishOne(context, item) {
  const { pool, notifier } = context;
  let result;
  try {
    result = await publishAndAnnounce(context, item.story_id, item.chapter_id);
  } catch (error) {
    const permanent = error instanceof PermanentFailure;
    let attempts = await record(pool, item, 'failed', error.message.slice(0, 200));
    if (permanent && attempts < MAX_ATTEMPTS) {
      await pool.query('UPDATE scheduled_releases SET attempts = $2 WHERE chapter_id = $1', [item.chapter_id, MAX_ATTEMPTS]);
      attempts = MAX_ATTEMPTS;
    }
    console.error(`[schedule] ${item.story_id}/${item.chapter_id} yayınlanamadı (${attempts}. deneme):`, error.message);
    if (attempts === MAX_ATTEMPTS) await notifyFailure(pool, notifier, item, attempts);
    return 'failed';
  }
  if (result.status === 'skipped') {
    await record(pool, item, 'skipped', result.detail);
    console.log(`[schedule] ${item.story_id}/${item.chapter_id} atlandı: ${result.detail}`);
  }
  return result.status;
}

const NOW_ERRORS = { story_missing: [404, 'story_not_found'], plan_changed: [409, 'not_scheduled'],
  scheduled_missing: [409, 'not_scheduled'], not_published: [409, 'story_not_published'] };

/**
 * "Şimdi yayınla" (POST /v1/scheduled/:chapterId/publish-now): yalnız yazar, plan zamanı beklenmez.
 * Aynı bölüm zaten yayındaysa (çift çağrı, dakikalık iş önce davrandı) yeniden yayın ve duyuru yok.
 * Dönen: { status: 'published' | 'already_published', chapterNumber? }. Hatalar HttpError.
 */
export async function publishScheduledNow(context, uid, storyId, chapterId) {
  let result;
  try {
    result = await publishAndAnnounce(context, storyId, chapterId, { immediate: true, authorId: uid });
  } catch (error) {
    if (error instanceof NotAuthor) throw new HttpError(403, 'not_author');
    if (error instanceof PermanentFailure) throw new HttpError(409, error.message);
    throw error;
  }
  if (result.status === 'published') return { status: 'published', chapterNumber: result.number };
  if (result.detail === 'already_published') return { status: 'already_published' };
  const [status, code] = NOW_ERRORS[result.detail] ?? [409, 'not_scheduled'];
  throw new HttpError(status, code);
}

/**
 * Bir tur: zamanı gelen planlar sırayla. context: { pool, firestore, notifier, flags? }
 * (`flags.premiere` açıksa prömiyerli bölümün duyurusu `premiere_started`).
 * Dönen: { published, skipped, failed, waiting } sayıları.
 */
export async function publishDueChapters(context) {
  const counts = { published: 0, skipped: 0, failed: 0, waiting: 0 };
  for (const item of await dueChapters(context.pool)) {
    try {
      counts[await publishOne(context, item)] += 1;
    } catch (error) {
      counts.failed += 1;
      console.error(`[schedule] ${item.story_id}/${item.chapter_id} işlenemedi:`, error.message);
    }
  }
  return counts;
}
