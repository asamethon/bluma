// API sürecinin saatlik işleri (v4 Faz 3). Tek süreç çalıştığı için zamanlayıcı
// bellekte; yeniden başlatmada ilk tur 1 dakika sonra koşar. Hata bir sonraki
// turu engellemez. YouTube işleri yalnız anahtar varsa (YOUTUBE_API_KEY).
//   - presence: 1 günden eski satırlar silinir
//   - anket: 30 günü dolanlar kapanır, "Haber ver" bildirimi
//   - YouTube: 25 günü geçen eşleşmeler yenilenir, kuyruktakiler kota ölçüsünde aranır
import { closeExpiredPolls } from './services/chapterRelease.js';

const HOUR = 60 * 60 * 1000;

export async function cleanupPresence(pool) {
  const { rowCount } = await pool.query("DELETE FROM presence WHERE seen_at < now() - interval '1 day'");
  return rowCount;
}

export async function runHourly({ pool, notifier, songs, youtubeEnabled }) {
  const steps = [
    ['presence', () => cleanupPresence(pool)],
    ['polls', () => closeExpiredPolls(pool, notifier)],
    ...(youtubeEnabled ? [['youtube-refresh', () => songs.refresh()], ['youtube-queue', () => songs.processQueue()]] : []),
  ];
  for (const [name, step] of steps) {
    try {
      const count = await step();
      if (count) console.log(`[jobs] ${name}: ${count}`);
    } catch (error) {
      console.error(`[jobs] ${name} başarısız:`, error.message);
    }
  }
}

export function startJobs(context) {
  const tick = () => void runHourly(context);
  const first = setTimeout(tick, 60_000);
  const timer = setInterval(tick, HOUR);
  first.unref();
  timer.unref();
}
