// API sürecinin saatlik işleri (v4 Faz 3). Tek süreç çalıştığı için zamanlayıcı
// bellekte; yeniden başlatmada ilk tur 1 dakika sonra koşar. Hata bir sonraki
// turu engellemez. YouTube işleri yalnız anahtar varsa (YOUTUBE_API_KEY).
//   - presence: 1 günden eski satırlar silinir
//   - anket: 30 günü dolanlar kapanır, "Haber ver" bildirimi
//   - Yazara Sor: 30 günü dolan yanıtsız soru silinir, silinenlerin gövdesi 30 günde boşaltılır
//   - YouTube: 25 günü geçen eşleşmeler yenilenir, kuyruktakiler kota ölçüsünde aranır
// Dakikalık iş (v4 Faz 4): planlı yayın (services/scheduledPublish.js), yalnız
// `scheduledPublish` bayrağı açıkken. Bayrak acil kapatma anahtarıdır: kapalıyken hiçbir
// planlı bölüm yayınlanmaz, planlar bekler. Bir tur bitmeden yenisi başlamaz.
// Aynı turda prömiyer kapanışı ve taşıması (services/premiereClose.js, PR 4.8): bayraktan
// bağımsız koşar (bayrak kapalıyken mesaj yazılamadığı için taşınacak bir şey de olmaz);
// yazara özet bildirimi yalnız `premiere` bayrağı açıkken.
import { closeExpiredPolls } from './services/chapterRelease.js';
import { closeDuePremieres } from './services/premiereClose.js';
import { cleanupQuestions } from './services/questionAdmin.js';
import { publishDueChapters } from './services/scheduledPublish.js';

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

export async function cleanupPresence(pool) {
  const { rowCount } = await pool.query("DELETE FROM presence WHERE seen_at < now() - interval '1 day'");
  return rowCount;
}

export async function runHourly({ pool, notifier, songs, youtubeEnabled }) {
  const steps = [
    ['presence', () => cleanupPresence(pool)],
    ['polls', () => closeExpiredPolls(pool, notifier)],
    ['questions', () => cleanupQuestions(pool)],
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

/** Bir dakikalık tur. Bayrak kapalıysa (ya da Firestore yoksa) hiçbir şey yapmaz. */
export async function runMinute({ pool, notifier, firestore, flags }) {
  if (flags?.scheduledPublish !== true || !firestore) return null;
  try {
    const counts = await publishDueChapters({ pool, firestore: firestore(), notifier, flags });
    const busy = Object.entries(counts).filter(([, n]) => n).map(([k, n]) => `${k}:${n}`).join(' ');
    if (busy) console.log(`[jobs] schedule: ${busy}`);
    return counts;
  } catch (error) {
    console.error('[jobs] schedule başarısız:', error.message);
    return null;
  }
}

/** Prömiyer odaları: süresi dolanı kapat, mesajlarını yorumlara taşı. */
export async function runPremiereMinute(context) {
  try {
    const counts = await closeDuePremieres(context);
    const busy = Object.entries(counts).filter(([, n]) => n).map(([k, n]) => `${k}:${n}`).join(' ');
    if (busy) console.log(`[jobs] premiere: ${busy}`);
    return counts;
  } catch (error) {
    console.error('[jobs] premiere başarısız:', error.message);
    return null;
  }
}

/** `firestore`: Admin Firestore'u döndüren fonksiyon (ilk kullanımda kurulur). */
export function startMinuteJobs(context) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runMinute(context);
      await runPremiereMinute(context);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => void tick(), MINUTE);
  timer.unref();
}
