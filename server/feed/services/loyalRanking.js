// Sadık Okurlar sıralaması ve gecelik iş (v4 Faz 4, PR 4.11; plan §7, karar §12-5, §12-6).
//
// Tanım (hikâye başına ilk 5): `chapter_finishes`'tan, hikâyenin BUGÜN yayındaki bölümleri
// (`chapter_ids`) sayılır. Sıra: farklı bitirilen bölüm ↓, toplam bitiş (yeniden okuma dahil) ↓,
// o sayıya erken ulaşan önce, kimlik (kararlılık). Listeye girmek için en az 3 bölüm.
// Dışarıda kalanlar: yazarın kendisi, yazarla arasında engel olan (iki yön), gizli hesaplar,
// "Sadık Okur listelerinde görün" kapalı olanlar (users.show_in_loyal_readers), aynada olmayan
// (silinmiş) hesaplar. Yetişkin (`is_adult`) ve gizlenmiş hikâyede liste HİÇ hesaplanmaz;
// var olan satırlar silinir.
//
// Gecelik iş: istenen liste hesaplanır, `loyal_readers` ona eşitlenir (düşen silinir, kalanın
// sırası güncellenir, `since` korunur), her giren için `reader_badges` (iz kalır; en iyi sıra).
// Yeni girenlere `loyal_reader` bildirimi (lib/loyalNotices.js) yalnız `loyalReaders` bayrağı
// açıkken ve dolum gecesi değilken; aksi hâlde girişler "duyuruldu" sayılır (geriye dönük
// bildirim yok). Bildirim yazımı düşerse satır duyurulmamış kalır, ertesi gece yeniden denenir.
// İzin listesi (PR 4.12b): ayarlıysa yalnız listedekilerin girişi okunur ve bildirilir; diğerleri
// duyurulmamış bekler (her gece yeniden okunmaz). Bekleyen biri listeden düşerse satırı silinir,
// liste kalktığında da bildirim almaz. Dolum gecesi / bayrak kapalı: herkes duyuruldu (değişmedi).
import { withTransaction } from '../db.js';
import { loyalReaderNotice } from '../lib/loyalNotices.js';
import { notBlocked } from '../lib/visibility.js';

export const LOYAL_LIST_SIZE = 5;
export const LOYAL_MIN_CHAPTERS = 3;
const LOCK_ID = 7_235_011; // gecelik Sadık Okur işi (iki süreç aynı anda koşmasın)

/**
 * Uygun okurların sıralaması. $1: hikâye kimlikleri (NULL: hepsi), $2: en az bölüm.
 * Sütunlar: story_id, user_id, chapters, rereads, rank.
 */
export const rankingSql = `
  WITH totals AS (
    SELECT f.story_id, f.user_id, count(*)::int AS chapters, sum(f.finish_count)::int AS finishes,
           max(f.first_finished_at) AS reached_at
      FROM chapter_finishes f
      JOIN stories s ON s.id = f.story_id
      JOIN users u ON u.id = f.user_id
     WHERE ($1::text[] IS NULL OR f.story_id = ANY ($1::text[]))
       AND NOT s.is_adult AND NOT s.is_hidden AND f.chapter_id = ANY (s.chapter_ids)
       AND f.user_id <> s.author_id
       AND NOT u.private_account AND u.show_in_loyal_readers
       AND ${notBlocked('s.author_id', 'f.user_id')}
     GROUP BY f.story_id, f.user_id
    HAVING count(*) >= $2::int)
  SELECT story_id, user_id, chapters, finishes - chapters AS rereads,
         row_number() OVER (PARTITION BY story_id
                            ORDER BY chapters DESC, finishes DESC, reached_at, user_id)::int AS rank
    FROM totals`;

/**
 * `loyal_readers`'ı bugünkü sıralamaya eşitler (transaction içinde çağrılır).
 * `storyIds`: yalnız bu hikâyeler (demo/test); null: hepsi. Dönen: sayılar.
 */
export async function refreshLoyalReaders(tx, storyIds = null) {
  const { rows } = await tx.query(
    `SELECT * FROM (${rankingSql}) r WHERE rank <= ${LOYAL_LIST_SIZE}`, [storyIds, LOYAL_MIN_CHAPTERS]);
  const col = key => rows.map(row => row[key]);
  const { rowCount: dropped } = await tx.query(
    `DELETE FROM loyal_readers l
      WHERE ($3::text[] IS NULL OR l.story_id = ANY ($3::text[]))
        AND NOT EXISTS (SELECT 1 FROM unnest($1::text[], $2::text[]) AS k(s, u)
                         WHERE k.s = l.story_id AND k.u = l.user_id)`,
    [col('story_id'), col('user_id'), storyIds]);
  const { rows: written } = await tx.query(
    `INSERT INTO loyal_readers (story_id, user_id, rank, chapters, rereads)
     SELECT * FROM unnest($1::text[], $2::text[], $3::smallint[], $4::int[], $5::int[])
     ON CONFLICT (story_id, user_id) DO UPDATE
        SET rank = EXCLUDED.rank, chapters = EXCLUDED.chapters, rereads = EXCLUDED.rereads
     RETURNING (xmax = 0) AS inserted`,
    [col('story_id'), col('user_id'), col('rank'), col('chapters'), col('rereads')]);
  await tx.query(
    `INSERT INTO reader_badges (user_id, kind, story_id, rank)
     SELECT u, 'loyal_reader', s, r FROM unnest($1::text[], $2::text[], $3::smallint[]) AS k(u, s, r)
     ON CONFLICT (user_id, kind, story_id, chapter_id) DO UPDATE
        SET rank = LEAST(reader_badges.rank, EXCLUDED.rank)`,
    [col('user_id'), col('story_id'), col('rank')]);
  return {
    stories: new Set(col('story_id')).size,
    listed: rows.length,
    entered: written.filter(row => row.inserted).length,
    dropped,
  };
}

/** Duyurulmamış girişler: bildirim listesi (`allowlist`: yalnız bu uid'ler; null: hepsi). */
async function pendingNotices(db, allowlist) {
  const { rows } = await db.query(
    `SELECT l.story_id, l.user_id, l.rank, s.title, s.author_id
       FROM loyal_readers l JOIN stories s ON s.id = l.story_id
      WHERE NOT l.announced AND ($1::text[] IS NULL OR l.user_id = ANY ($1::text[]))
      ORDER BY l.story_id, l.rank`, [allowlist]);
  return rows.map(row => ({ storyId: row.story_id, userId: row.user_id,
    notice: loyalReaderNotice({ userId: row.user_id, storyId: row.story_id, authorId: row.author_id,
      story: row.title, rank: row.rank }) }));
}

async function markAnnounced(db, items = null) {
  if (!items) return db.query('UPDATE loyal_readers SET announced = true WHERE NOT announced');
  return db.query(
    `UPDATE loyal_readers l SET announced = true
       FROM unnest($1::text[], $2::text[]) AS k(s, u) WHERE l.story_id = k.s AND l.user_id = k.u`,
    [items.map(item => item.storyId), items.map(item => item.userId)]);
}

/**
 * Gecelik tur. `flags.loyalReaders` kapalıyken de liste hesaplanır (uçlar bayrakla kapalı),
 * yalnız bildirim gitmez. Başka bir koşu sürüyorsa null.
 */
export async function runLoyalNight({ pool, notifier, flags, noticeAllowlist = null }) {
  const outcome = await withTransaction(pool, async tx => {
    const { rows: [lock] } = await tx.query('SELECT pg_try_advisory_xact_lock($1) AS ok', [LOCK_ID]);
    if (!lock.ok) return null;
    const { rows: [state] } = await tx.query('SELECT silent_next FROM loyal_job_state WHERE id = 1 FOR UPDATE');
    const counts = await refreshLoyalReaders(tx);
    return { ...counts, silent: state?.silent_next !== false };
  });
  if (!outcome) return null;

  let notified = 0;
  if (outcome.silent || flags?.loyalReaders !== true) {
    await markAnnounced(pool);
  } else {
    const pending = await pendingNotices(pool, noticeAllowlist);
    if (pending.length) {
      const result = await notifier.readerNotices(pending.map(item => item.notice));
      if (!result?.failed) {
        await markAnnounced(pool, pending);
        notified = result?.created ?? pending.length;
      }
    }
  }
  const summary = { ...outcome, notified };
  await pool.query('UPDATE loyal_job_state SET silent_next = false, last_run_at = now(), last_result = $1 WHERE id = 1',
    [JSON.stringify(summary)]);
  return summary;
}
