// Dönüm noktası bildirimi (v4 Faz 4, PR 4.12). API'nin dakikalık işi (jobs.js) çağırır;
// sync yalnız tespit eder (services/milestones.js), bayrak (FEATURE_FLAGS) API'de.
//
// `milestones` bayrağı kapalıyken bekleyen satırlar `skipped` olur: tespit sürer, bildirim
// gitmez, bayrak sonradan açılınca da eskiler bildirilmez. Açıkken konu + tür başına yalnız EN
// BÜYÜK bekleyen eşik bildirilir (sync kopukken iki eşik birden geçildiyse tek bildirim),
// küçükler `skipped`. Yazar ya da hikâye aynada yoksa (silindi, gizlendi) `skipped`.
// Bildirim kimliği deterministik (lib/milestones.js): yazım yarıda kalırsa satırlar `pending`
// kalır, sonraki tur var olanı atlayıp eksikleri yazar.
// İzin listesi (PR 4.12b, `noticeAllowlist`): bayrak açıkken yalnız listedeki yazarların satırları
// okunur (WHERE'de: LIMIT bekleyen yabancı satırlarda takılmasın); diğerleri `pending` kalır.
import { daysSince, milestoneNotice } from '../lib/milestones.js';

const BATCH = 100;

const mark = (pool, keys, notice) => (keys.length ? pool.query(
  `UPDATE milestones_reached m SET notice = $4 FROM unnest($1::text[], $2::text[], $3::int[]) AS k(s, kind, t)
    WHERE m.subject_id = k.s AND m.kind = k.kind AND m.threshold = k.t AND m.notice = 'pending'`,
  [keys.map(row => row.subject_id), keys.map(row => row.kind), keys.map(row => row.threshold), notice])
  : Promise.resolve());

export async function deliverMilestones({ pool, notifier, flags, noticeAllowlist = null, now = new Date() }) {
  if (flags?.milestones !== true) {
    const { rowCount } = await pool.query("UPDATE milestones_reached SET notice = 'skipped' WHERE notice = 'pending'");
    return { sent: 0, skipped: rowCount };
  }
  const { rows } = await pool.query(
    `SELECT m.subject_id, m.kind, m.threshold, m.user_id, m.story_id,
            u.id AS author_exists, u.username, u.display_name,
            s.id AS story_exists, s.is_hidden, s.title, s.cover_image, s.created_at AS story_created_at,
            (SELECT min(created_at) FROM stories a WHERE a.author_id = m.user_id AND NOT a.is_hidden) AS first_story_at,
            max(m.threshold) OVER (PARTITION BY m.subject_id, m.kind) AS top
       FROM milestones_reached m
       LEFT JOIN users u ON u.id = m.user_id
       LEFT JOIN stories s ON s.id = m.story_id
      WHERE m.notice = 'pending' AND ($2::text[] IS NULL OR m.user_id = ANY ($2::text[]))
      ORDER BY m.reached_at LIMIT $1`, [BATCH, noticeAllowlist]);
  const usable = row => row.author_exists && (row.kind === 'followers' || (row.story_exists && !row.is_hidden));
  const send = rows.filter(row => usable(row) && row.threshold === row.top);
  const skip = rows.filter(row => !send.includes(row));
  const notices = send.map(row => milestoneNotice({
    userId: row.user_id, kind: row.kind, threshold: row.threshold,
    story: row.story_id ? { id: row.story_id, title: row.title ?? '', coverImage: row.cover_image } : null,
    author: { name: row.display_name || row.username || '', handle: row.username || null },
    days: daysSince(row.kind === 'followers' ? row.first_story_at : row.story_created_at, now),
  }));
  await mark(pool, skip, 'skipped');
  if (!notices.length) return { sent: 0, skipped: skip.length };
  const result = await notifier.readerNotices(notices);
  if (result?.failed) return { sent: 0, skipped: skip.length, failed: result.failed };
  await mark(pool, send, 'sent');
  return { sent: send.length, skipped: skip.length };
}
