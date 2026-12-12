// Bölüm şarkısının YouTube eşleşmesi (v4 Faz 3, §7). Şarkı başına tek satır,
// kota tek yerde sayılır. YouTube API verisi 30 günden eski sunulmaz: eşleşmeler
// 25 günde bir yenilenir (videos.list), silinen/gömülemez video `gone` olur ve
// ertesi gün yeniden aranır. Kota dolunca istek kuyruğa alınır (202).
// Aramanın seçilebilir adayları sıralı saklanır: oynatıcı videoyu çalamazsa
// (`reportUnplayable`) sıradaki adaya geçilir; hiçbiri kalmazsa `unplayable`.
import { rankVideos } from '../lib/pickVideo.js';

/** Saklanan yedek aday sayısı (arama en çok 8 döndürür). */
const MAX_CANDIDATES = 8;

// YouTube kotası Pasifik saatiyle gece yarısı sıfırlanır.
const QUOTA_DAY = "(now() AT TIME ZONE 'America/Los_Angeles')::date";
const FRESH = "interval '30 days'";

/** Testte sahte istemcilerle kurulur. `dailyLimit`: günlük search.list sayısı. */
export function createSongMatcher({ pool, itunes, youtube, dailyLimit = 100 }) {
  const inFlight = new Map();

  async function reserveSearch() {
    if (dailyLimit <= 0) return false;
    const { rows } = await pool.query(
      `INSERT INTO youtube_quota (day, searches) VALUES (${QUOTA_DAY}, 1)
       ON CONFLICT (day) DO UPDATE SET searches = youtube_quota.searches + 1
         WHERE youtube_quota.searches < $1
       RETURNING searches`, [dailyLimit]);
    return rows.length > 0;
  }

  async function exhaustQuota() {
    await pool.query(
      `INSERT INTO youtube_quota (day, searches) VALUES (${QUOTA_DAY}, $1)
       ON CONFLICT (day) DO UPDATE SET searches = greatest(youtube_quota.searches, $1)`, [dailyLimit]);
  }

  /** Satırı arar; kota yoksa ya da YouTube hata verirse kuyrukta kalır. Dönen: yeni durum. */
  async function search(row) {
    if (!(await reserveSearch())) return { status: 'queued' };
    let ranked;
    try {
      ranked = rankVideos(await youtube.search(`${row.artist} ${row.title}`), row).slice(0, MAX_CANDIDATES);
    } catch (error) {
      if (error.status === 403) await exhaustQuota();
      console.error('[youtube] arama başarısız:', error.message);
      return { status: 'queued' };
    }
    const videoId = ranked[0] ?? null;
    await pool.query(
      `UPDATE song_matches SET status = $2, video_id = $3, refreshed_at = now(), candidates = $4, rejected = '{}',
              matched_at = CASE WHEN $3::text IS NULL THEN matched_at ELSE now() END
        WHERE track_id = $1`, [row.track_id, videoId ? 'matched' : 'no_match', videoId, ranked]);
    return videoId ? { status: 'matched', videoId } : { status: 'no_match' };
  }

  async function resolve(trackId) {
    const { rows: [row] } = await pool.query(
      `SELECT track_id, title, artist, video_id, status, refreshed_at > now() - ${FRESH} AS fresh
         FROM song_matches WHERE track_id = $1`, [trackId]);
    if (row?.status === 'matched' && row.fresh) return { status: 'matched', videoId: row.video_id };
    if (row?.status === 'no_match' && row.fresh) return { status: 'no_match' };
    if (row?.status === 'unplayable' && row.fresh) return { status: 'unplayable' };
    if (row) return search(row);
    const song = await itunes.lookup(trackId);
    if (!song) {
      await pool.query(
        `INSERT INTO song_matches (track_id, title, artist, status, refreshed_at) VALUES ($1, '', '', 'no_match', now())
         ON CONFLICT (track_id) DO NOTHING`, [trackId]);
      return { status: 'no_match' };
    }
    await pool.query(
      `INSERT INTO song_matches (track_id, title, artist, status) VALUES ($1, $2, $3, 'queued')
       ON CONFLICT (track_id) DO NOTHING`, [trackId, song.title.slice(0, 300), song.artist.slice(0, 300)]);
    return search({ track_id: trackId, ...song });
  }

  return {
    /** GET /v1/songs/:trackId/youtube → { status: matched|no_match|queued, videoId? }. */
    find(trackId) {
      const key = String(trackId);
      if (!inFlight.has(key)) inFlight.set(key, resolve(trackId).finally(() => inFlight.delete(key)));
      return inFlight.get(key);
    },

    /**
     * Oynatıcı `videoId`'yi çalamadı (101/150 gömme yasak, 100 kaldırılmış, bölge): video
     * reddedilir, sıradaki aday seçilir ve herkes için saklanır. Bildirilen video artık
     * eşleşme değilse (başka okur az önce bildirdi) bugünkü durum döner, bir şey değişmez.
     */
    async reportUnplayable(trackId, videoId) {
      const { rows: [row] } = await pool.query(
        `UPDATE song_matches
            SET rejected = CASE WHEN video_id = $2 THEN array_append(rejected, $2) ELSE rejected END
          WHERE track_id = $1
          RETURNING status, video_id, candidates, rejected`, [trackId, videoId]);
      if (!row) return { status: 'no_match' };
      if (row.status !== 'matched' || row.video_id !== videoId) {
        return row.status === 'matched' ? { status: 'matched', videoId: row.video_id } : { status: row.status };
      }
      const next = row.candidates.find(id => !row.rejected.includes(id)) ?? null;
      await pool.query(
        `UPDATE song_matches SET video_id = $2, status = $3, refreshed_at = now()
          WHERE track_id = $1 AND video_id = $4`, [trackId, next, next ? 'matched' : 'unplayable', videoId]);
      return next ? { status: 'matched', videoId: next } : { status: 'unplayable' };
    },

    /** Kuyruktakileri (ve ertesi günü gelmiş `gone` satırlarını) kota bitene dek arar. */
    async processQueue(max = 50) {
      const { rows } = await pool.query(
        `SELECT track_id, title, artist FROM song_matches
          WHERE title <> '' AND (status = 'queued'
             OR (status = 'gone' AND refreshed_at < now() - interval '1 day')
             OR (status IN ('no_match', 'unplayable') AND refreshed_at < now() - ${FRESH}))
          ORDER BY requested_at LIMIT $1`, [max]);
      let searched = 0;
      for (const row of rows) {
        const result = await search(row);
        if (result.status === 'queued') break;
        searched++;
      }
      return searched;
    },

    /** 25 günü geçen eşleşmeleri videos.list ile yeniler (50'lik gruplar). */
    async refresh(max = 500) {
      const { rows } = await pool.query(
        `SELECT track_id, video_id FROM song_matches
          WHERE status = 'matched' AND refreshed_at < now() - interval '25 days'
          ORDER BY refreshed_at LIMIT $1`, [max]);
      for (let start = 0; start < rows.length; start += 50) {
        const group = rows.slice(start, start + 50);
        const alive = await youtube.embeddable(group.map(row => row.video_id));
        const gone = group.filter(row => !alive.has(row.video_id)).map(row => row.track_id);
        await pool.query(
          `UPDATE song_matches SET refreshed_at = now(),
                  status = CASE WHEN track_id = ANY ($2) THEN 'gone' ELSE status END,
                  video_id = CASE WHEN track_id = ANY ($2) THEN NULL ELSE video_id END
            WHERE track_id = ANY ($1)`, [group.map(row => row.track_id), gone]);
      }
      return rows.length;
    },
  };
}
