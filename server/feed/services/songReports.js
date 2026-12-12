// "Bu video çalınmıyor" bildiriminin süzgeci (songMatch.reportUnplayable). Bildirim
// herkesin eşleşmesini değiştirdiği için tek kişiye güvenilmez: video önce videos.list
// ile yeniden doğrulanır (1 birim, 10 dk önbellek). API'ye göre bozuksa (silinmiş, gizli,
// gömme kapalı, TR'de kısıtlı) tek bildirim yeter; sağlamsa ya da doğrulanamadıysa
// 24 saat içinde en az 2 farklı kullanıcı bildirmeli. Bildirenler bellekte (tek süreç;
// yeniden başlatmada sıfırlanır, en kötü ihtimalle iki bildirim daha gerekir).
// Kullanıcı başına hız sınırı: limits.songReport.

/** API'ye göre sağlam videoyu geçmek için gereken farklı bildiren. */
const REPORTS_NEEDED = 2;
const REPORT_WINDOW_MS = 24 * 60 * 60_000;
const VERIFY_CACHE_MS = 10 * 60_000;
const MAX_VERDICTS = 1000;

export function createReportGuard({ youtube, now = Date.now }) {
  /** `${trackId}:${videoId}` → Map(uid → bildirim zamanı). */
  const reporters = new Map();
  /** videoId → { broken, at }. */
  const verdicts = new Map();

  /** videos.list'e göre bozuk mu. Hata → false (doğrulanamadı, iki kullanıcı kuralı geçerli). */
  async function isBroken(videoId) {
    const cached = verdicts.get(videoId);
    if (cached && now() - cached.at < VERIFY_CACHE_MS) return cached.broken;
    let broken;
    try {
      broken = !(await youtube.inspect([videoId])).get(videoId)?.playable;
    } catch (error) {
      console.error('[youtube] video doğrulanamadı:', error.message);
      return false;
    }
    verdicts.set(videoId, { broken, at: now() });
    if (verdicts.size > MAX_VERDICTS) verdicts.delete(verdicts.keys().next().value);
    return broken;
  }

  /** Bildireni kaydeder; pencere içindeki farklı bildiren sayısı. */
  function count(key, uid) {
    const at = now();
    for (const [other, seen] of reporters) {
      for (const [id, time] of seen) if (at - time > REPORT_WINDOW_MS) seen.delete(id);
      if (!seen.size) reporters.delete(other);
    }
    const seen = reporters.get(key) ?? new Map();
    seen.set(uid, at);
    reporters.set(key, seen);
    return seen.size;
  }

  return {
    /** Bildirim eşleşmeyi değiştirmeye yeter mi (bugünkü eşleşme için çağrılır). */
    async accept(trackId, videoId, uid) {
      if (await isBroken(videoId)) return true;
      return count(`${trackId}:${videoId}`, uid) >= REPORTS_NEEDED;
    },
    /** Video geçildi: bildirenler sıfırlanır. */
    forget(trackId, videoId) {
      reporters.delete(`${trackId}:${videoId}`);
    },
  };
}
