// Bluma Akış servisi (API). Bkz. README.md, docs/AKIS-API.md ve
// docs/V4-KODLAMA-PLANI.md. Uçlar app.js'te.
import { createApp } from './app.js';
import { verifyFirebaseClaims } from './auth.js';
import { createPool } from './db.js';
import { firestoreNotifier } from './lib/firestoreNotifier.js';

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

const app = createApp({
  pool,
  verifyClaims: verifyFirebaseClaims,
  flags,
  mediaOrigin: process.env.MEDIA_ORIGIN || undefined,
  notifier: firestoreNotifier,
});

const server = app.listen(PORT, HOST, () => console.log(`Bluma Akış servisi ${HOST}:${PORT}`));

// systemd stop/restart: açık istekleri bitir, havuzu kapat.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => server.close(() => void pool.end().finally(() => process.exit(0))));
}
