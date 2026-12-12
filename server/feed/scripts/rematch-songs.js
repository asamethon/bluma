// TEK SEFERLİK: 11-12 Aralık sıralama düzeltmesinden (Topic önce, aynı adlı başka
// sanatçı yok; e655b30) ÖNCE yapılmış YouTube eşleşmelerini bugünkü sıralamayla yeniden
// değerlendirir. Örnek: "Deli Gönlüm" (607166664) Topic yerine sıradan yüklemeye bağlıydı.
//
// Eski eşleşme = `status = 'matched'` ve aday listesi boş (adaylar 006'dan beri saklanıyor).
//   1. Ucuz tur (her koşuda): mevcut videolar videos.list ile okunur (50 video = 1 birim).
//      Video TR'de çalınabiliyor ve bugünkü sıralamada en üst katta (Topic / resmi ses) ise
//      KALIR. Değilse (sıradan yükleme, klip, artık seçilmeyen, silinmiş, gömme kapalı,
//      TR'de kısıtlı) yeniden aranır.
//   2. Arama (yalnız --yes): search.list, 100 birim. Canlı API ile AYNI günlük sayaçtan
//      (youtube_quota) düşer; günlük sınırın (YOUTUBE_DAILY_SEARCH_LIMIT, 100) son
//      --reserve kadarı (varsayılan 20) okurlara bırakılır. Kota bitince durur; ertesi
//      gün (Pasifik gece yarısı = TR 11:00) aynı komut kaldığı yerden sürer (aranan
//      satırın aday listesi dolar, bir daha seçilmez).
//   Yeni arama boş dönerse eski video çalınabiliyorsa tek aday olarak kalır.
//
//   node scripts/rematch-songs.js --dry-run              kaç satır, hangileri aranacak, kota hesabı
//   node scripts/rematch-songs.js --yes [--max 30]       arar ve yazar (--max: bu koşuda en çok N arama)
//   node scripts/rematch-songs.js --yes --reserve 40     okurlara daha çok arama bırak
//
// Sunucuda YOUTUBE_API_KEY gerekir (anahtar VPS IP'siyle kısıtlı). Komutlar: PR açıklaması.
import { createPool } from '../db.js';
import { createYouTube, itunes } from '../lib/musicApis.js';
import { videoTier } from '../lib/pickVideo.js';
import { createSongMatcher } from '../services/songMatch.js';

const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const index = argv.indexOf(name);
  const value = index >= 0 ? Number(argv[index + 1]) : fallback;
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};
const confirmed = argv.includes('--yes');
const dryRun = argv.includes('--dry-run');
const DAILY = Number(process.env.YOUTUBE_DAILY_SEARCH_LIMIT || 100);
const RESERVE = option('--reserve', 20);
const MAX = option('--max', Infinity);
const UNITS_PER_SEARCH = 100;

const REASONS = {
  gone: 'silinmiş ya da gizli',
  blocked: 'TR\'de gömülü çalınamıyor',
  rejected: 'bugünkü sıralamada seçilmez',
  plain: 'Topic / resmi ses değil',
  last: 'klip / canlı / lyric',
};

/** Mevcut videoyu sınıflar: null = kalır, değilse yeniden arama nedeni. */
function classify(row, info) {
  if (!info) return 'gone';
  if (!info.playable) return 'blocked';
  const tier = videoTier({ title: info.title, channelTitle: info.channelTitle }, row);
  if (tier === null) return 'rejected';
  return tier === 0 ? null : tier === 1 ? 'plain' : 'last';
}

async function inspectAll(youtube, rows) {
  const infos = new Map();
  for (let start = 0; start < rows.length; start += 50) {
    const found = await youtube.inspect(rows.slice(start, start + 50).map(row => row.video_id));
    for (const [id, info] of found) infos.set(id, info);
  }
  return infos;
}

async function main(pool) {
  if (confirmed === dryRun) {
    console.log('Kullanım: --dry-run  |  --yes [--max N] [--reserve N]');
    return 2;
  }
  const youtube = createYouTube();
  if (!youtube.enabled) {
    console.error('YOUTUBE_API_KEY yok. Sunucuda bluma-feed biriminin ortamıyla çalıştır (PR açıklaması).');
    return 1;
  }
  const { rows } = await pool.query(
    `SELECT track_id, title, artist, video_id FROM song_matches
      WHERE status = 'matched' AND video_id IS NOT NULL AND cardinality(candidates) = 0 AND title <> ''
      ORDER BY requested_at, track_id`);
  const matcher = createSongMatcher({ pool, itunes, youtube, dailyLimit: Math.max(0, DAILY - RESERVE) });
  const inspectUnits = Math.ceil(rows.length / 50);
  console.log(`Eski eşleşme (aday listesi boş): ${rows.length} satır. videos.list: ${inspectUnits} birim.`);
  if (!rows.length) return 0;

  const infos = await inspectAll(youtube, rows);
  const keep = [];
  const search = [];
  for (const row of rows) {
    const reason = classify(row, infos.get(row.video_id));
    if (reason) search.push({ ...row, reason, playable: Boolean(infos.get(row.video_id)?.playable) });
    else keep.push(row);
  }
  const counts = Object.fromEntries(Object.keys(REASONS).map(key => [key, search.filter(row => row.reason === key).length]));
  console.log(`Kalır (Topic / resmi ses, TR'de çalınıyor): ${keep.length}`);
  console.log(`Yeniden aranacak: ${search.length}  (${Object.entries(counts).filter(([, n]) => n)
    .map(([key, n]) => `${REASONS[key]}: ${n}`).join(', ') || '-'})`);
  for (const row of search) {
    const info = infos.get(row.video_id);
    console.log(`  ${row.track_id}  ${row.artist} - ${row.title}  [${row.video_id}] ${REASONS[row.reason]}`
      + (info ? `  «${info.title}» / ${info.channelTitle}` : ''));
  }

  const used = await matcher.searchesToday();
  const budget = Math.min(MAX, Math.max(0, DAILY - RESERVE - used));
  const perDay = Math.max(1, DAILY - RESERVE);
  console.log(`Kota: bugün ${used}/${DAILY} arama kullanıldı; okurlara ${RESERVE} arama ayrılı. `
    + `Bu koşu en çok ${Math.min(budget, search.length)} arama (${Math.min(budget, search.length) * UNITS_PER_SEARCH} birim) `
    + `+ ${inspectUnits} birim. Hepsi için ${search.length} arama ≈ ${Math.ceil(search.length / perDay)} gün.`);
  if (!confirmed) {
    console.log('Kuru çalıştırma: hiçbir şey yazılmadı, arama yapılmadı. Yazmak için --yes.');
    return 0;
  }

  // Kalanların aday listesi doldurulur: bir sonraki koşuda yeniden okunmazlar.
  if (keep.length) {
    await pool.query(
      `UPDATE song_matches SET candidates = ARRAY[video_id]
        WHERE track_id = ANY ($1) AND status = 'matched' AND cardinality(candidates) = 0`,
      [keep.map(row => row.track_id)]);
  }
  let searched = 0;
  let changed = 0;
  for (const row of search) {
    if (searched >= budget) break;
    const result = await matcher.rematch(row, { keepOld: row.playable });
    if (result.status === 'queued') break;
    searched++;
    if (result.status === 'skipped') continue;
    if (result.status === 'no_match') console.log(`  ${row.track_id}  ${row.artist} - ${row.title}: eşleşme kalmadı (no_match)`);
    else if (result.changed) {
      changed++;
      console.log(`  ${row.track_id}  ${row.artist} - ${row.title}: ${row.video_id} → ${result.videoId}`);
    }
  }
  const left = search.length - searched;
  console.log(`Arandı: ${searched}, değişti: ${changed}, kalan: ${left}.`
    + (left ? ' Kota bu koşu için bitti; yarın TR 11:00\'den sonra aynı komutla sürer.' : ' Bitti.'));
  return 0;
}

const pool = createPool();
main(pool)
  .then(code => { process.exitCode = code; })
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => pool.end());
