// Bluma Akış servisi (API). Bkz. README.md, docs/AKIS-API.md ve
// docs/V4-KODLAMA-PLANI.md. Uçlar app.js'te.
import { createApp } from './app.js';
import { verifyFirebaseClaims } from './auth.js';
import { createPool } from './db.js';
import { startJobs, startMinuteJobs, startNightlyJobs } from './jobs.js';
import { adminFirestore, firestoreNotifier } from './lib/firestoreNotifier.js';
import { allowlistLogLine, parseAllowlist } from './lib/noticeAllowlist.js';
import { createYouTube, itunes } from './lib/musicApis.js';
import { createSongMatcher } from './services/songMatch.js';

const PORT = Number(process.env.PORT || 8790);
// Yalnızca loopback: dış dünyaya Caddy/nginx konuşur (görsel servisiyle aynı).
const HOST = process.env.HOST || '127.0.0.1';

const pool = createPool();
pool.on('error', error => console.error('[pg] boşta bağlantı hatası:', error.message));

// Uzak bayraklar: systemd biriminde FEATURE_FLAGS='{"feed":true}' gibi JSON.
// Bozuk JSON hiçbir bayrağı açmaz. İstemci bilmediği bayrağı yok sayar.
const flags = (() => {
  try {
    const parsed = JSON.parse(process.env.FEATURE_FLAGS || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    console.error('[config] FEATURE_FLAGS okunamadı, bütün bayraklar kapalı.');
    return {};
  }
})();

// Sadık Okur, dönüm noktası, prömiyer başladı ve yeni soru bildirimleri yalnız bu uid'lere
// (lib/noticeAllowlist.js). /config'e girmez.
const noticeAllowlist = parseAllowlist(process.env.NOTICE_ALLOWLIST);
console.log(allowlistLogLine(noticeAllowlist));

// Gönderi etkileşim bildirimleri (yanıt, alıntı, bahsetme, beğeni/paylaşım özeti): yalnız
// FEED_NOTICES=1 iken yazılır (flags.conf, /config'e girmez). Kapalıyken liste uçları yine açık.
const feedNotices = process.env.FEED_NOTICES === '1';
console.log(`[notices] gönderi etkileşim bildirimleri ${feedNotices ? 'AÇIK' : 'kapalı'}`);

// YouTube eşleştirmesi: anahtar yoksa uç 503 döner, işler YouTube adımlarını atlar.
const youtube = createYouTube();
const dailyLimit = Number(process.env.YOUTUBE_DAILY_SEARCH_LIMIT || 100);
const matcher = createSongMatcher({ pool, itunes, youtube, dailyLimit });
const songs = { enabled: youtube.enabled, find: trackId => matcher.find(trackId),
  reportUnplayable: (trackId, videoId, uid) => matcher.reportUnplayable(trackId, videoId, uid) };

const app = createApp({
  pool,
  verifyClaims: verifyFirebaseClaims,
  flags,
  mediaOrigin: process.env.MEDIA_ORIGIN || undefined,
  notifier: firestoreNotifier,
  songs,
  firestore: adminFirestore,
  noticeAllowlist,
  feedNotices,
});

startJobs({ pool, notifier: firestoreNotifier, songs: matcher, youtubeEnabled: youtube.enabled });
startMinuteJobs({ pool, notifier: firestoreNotifier, firestore: adminFirestore, flags, noticeAllowlist, feedNotices });
startNightlyJobs({ pool, notifier: firestoreNotifier, flags, noticeAllowlist });

const server = app.listen(PORT, HOST, () => console.log(`Bluma Akış servisi ${HOST}:${PORT}`));

// systemd stop/restart: açık istekleri bitir, havuzu kapat.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => server.close(() => void pool.end().finally(() => process.exit(0))));
}
