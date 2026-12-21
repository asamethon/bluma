// Beğeni ve yeniden paylaşım özet bildirimleri (FEED_NOTICES=1). API'nin dakikalık işi çağırır
// (jobs.js runPostNoticesMinute).
//
// Neden özet: beğeni ve yeniden paylaşım tek dokunuşluk, geri alınabilir ve çok sık. Her biri
// ayrı bildirim olsa popüler bir gönderi yazarın listesini ve kilit ekranını doldurur, beğen/geri
// al döngüsü bildirim yağdırır. Yanıt, alıntı ve bahsetme ise içerik taşır: onlar olay başına
// ayrı ve anında (services/postNotices.js).
//
// Kurallar (gönderi + tür başına; durum post_notice_state):
//   - Bekleme (GRACE): etkileşim en az 60 sn eski olmadan bildirilmez. Bu sürede geri alınan
//     beğeni/paylaşım satırı silindiği için HİÇ yazılmaz. Yazılmış özet geri alınmaz; sonraki
//     özet o anki satırlardan sayılır (tutarlı: bildirim, yazıldığı andaki gerçek durumdur).
//   - Soğuma (COOLDOWN): aynı gönderiye en çok 30 dakikada bir özet. İlk beğeni ~1-2 dk içinde
//     "X gönderini beğendi" olarak gider, sonraki 30 dk'dakiler tek "X ve N kişi daha" olur.
//   - İlk tur ya da uzun kesintiden sonra yalnız son 15 dk (LOOKBACK) taranır: bayrak açıldığında
//     geçmişteki bütün beğeniler bildirim olarak yağmaz.
//   - Alıcı süzgeci olay bildirimleriyle aynı ruhta: kendi beğenin sayılmaz, silinmiş hesap,
//     iki yönlü engel ve yazarın sessize aldığı kişi özete girmez.
// Kimlik `postLikes_<gönderi>_<alıcı>_<tur>`: yazım yarıda kalırsa durum ilerlemez, sonraki tur
// aynı kimliği yeniden dener (var olan atlanır, kopya çıkmaz).
import { actorName, postDigestNotice } from '../lib/postNotices.js';
import { notBlocked } from '../lib/visibility.js';
import { recipientProfiles } from './postNotices.js';

export const DIGEST_TIMING = { graceMs: 60_000, cooldownMs: 30 * 60_000, lookbackMs: 15 * 60_000 };
const BATCH = 200;
const TABLE = { like: 'post_likes', repost: 'reposts' };

const pendingSql = table => `
WITH cand AS (
  SELECT e.post_id, p.author_id AS recipient, e.user_id, e.created_at
    FROM ${table} e
    JOIN posts p ON p.id = e.post_id AND p.deleted_at IS NULL AND p.hidden_at IS NULL
    JOIN users eu ON eu.id = e.user_id
    JOIN users au ON au.id = p.author_id
    LEFT JOIN post_notice_state st ON st.post_id = e.post_id AND st.kind = $1
   WHERE e.created_at <= $2 AND e.created_at > COALESCE(st.through, $3)
     AND e.user_id <> p.author_id
     AND (st.last_notice_at IS NULL OR st.last_notice_at <= $4)
     AND ${notBlocked('e.user_id', 'p.author_id')}
     AND NOT EXISTS (SELECT 1 FROM user_mutes um WHERE um.user_id = p.author_id AND um.muted_id = e.user_id)
)
SELECT c.post_id, c.recipient, count(*)::int AS count, COALESCE(max(st.rounds), 0) AS rounds,
       (array_agg(c.user_id ORDER BY c.created_at DESC, c.user_id))[1:2] AS actor_ids
  FROM cand c LEFT JOIN post_notice_state st ON st.post_id = c.post_id AND st.kind = $1
 GROUP BY c.post_id, c.recipient
 ORDER BY min(c.created_at) LIMIT $5`;

async function actors(pool, ids) {
  const { rows } = await pool.query(
    'SELECT id, username, display_name, profile_image FROM users WHERE id = ANY ($1)', [[...new Set(ids)]]);
  return new Map(rows.map(row => [row.id, { id: row.id, name: actorName(row), avatar: row.profile_image ?? null }]));
}

/** Bir tür için bekleyen özetleri yazar. Dönen: { sent, failed }. */
async function deliverKind({ pool, notifier }, kind, now, timing) {
  const cutoff = new Date(now.getTime() - timing.graceMs);
  const { rows } = await pool.query(pendingSql(TABLE[kind]), [kind, cutoff,
    new Date(now.getTime() - timing.lookbackMs), new Date(now.getTime() - timing.cooldownMs), BATCH]);
  if (!rows.length) return { sent: 0, failed: 0 };
  const people = await actors(pool, rows.flatMap(row => row.actor_ids));
  const profiles = await recipientProfiles(notifier, [...new Set(rows.map(row => row.recipient))]);
  const notices = rows.map(row => ({ row, notice: postDigestNotice({
    kind, postId: row.post_id, recipientId: row.recipient, round: row.rounds + 1, count: row.count,
    actors: row.actor_ids.map(id => people.get(id)).filter(Boolean), profile: profiles.get(row.recipient),
  }) }));
  const result = await notifier.postNotices(notices.map(item => item.notice));
  const failed = new Set(result?.failedIds ?? []);
  const done = notices.filter(item => !failed.has(item.notice.id)).map(item => item.row);
  if (done.length) {
    await pool.query(
      `INSERT INTO post_notice_state (post_id, kind, through, last_notice_at, rounds)
       SELECT unnest($1::bigint[]), $2, $3, $4, unnest($5::int[])
       ON CONFLICT (post_id, kind) DO UPDATE
         SET through = EXCLUDED.through, last_notice_at = EXCLUDED.last_notice_at, rounds = EXCLUDED.rounds`,
      [done.map(row => row.post_id), kind, cutoff, now, done.map(row => row.rounds + 1)]);
  }
  return { sent: done.length, failed: failed.size };
}

export async function deliverPostDigests(context, { now = new Date(), timing = DIGEST_TIMING } = {}) {
  const like = await deliverKind(context, 'like', now, timing);
  const repost = await deliverKind(context, 'repost', now, timing);
  return { likes: like.sent, reposts: repost.sent, failed: like.failed + repost.failed };
}
