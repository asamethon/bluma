// Bluma Akış servisi (API). Bkz. README.md ve docs/V4-KODLAMA-PLANI.md.
//
// Bu sürüm iskelettir: sağlık ve kimlik uçları. Akış uçları (/feed, /posts,
// /tags, ...) Faz 2'de eklenir.
//
//   GET /health   → 200 { ok: true, ... } | 503 (Postgres yok ya da sync durmuş)
//   GET /config   → { flags: {...} } uzak bayraklar (herkese açık, kimliksiz)
//   GET /v1/me    → Authorization: Bearer <idToken>; yansıyan profil ve sayılar
import express from 'express';
import rateLimit from 'express-rate-limit';
import { requireUser } from './auth.js';
import { createPool } from './db.js';
import { readHealth } from './health.js';

const PORT = Number(process.env.PORT || 8790);
// Yalnızca loopback: dış dünyaya Caddy/nginx konuşur (görsel servisiyle aynı).
const HOST = process.env.HOST || '127.0.0.1';

const pool = createPool();
pool.on('error', error => console.error('[pg] boşta bağlantı hatası:', error.message));

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120, // IP başına; Akış ekranı 45 sn'de bir yoklar, bol pay
  standardHeaders: true,
  legacyHeaders: false,
});

app.get('/health', async (_req, res) => {
  const health = await readHealth(pool);
  res.status(health.ok ? 200 : 503).json(health);
});

// Uzak bayraklar: systemd biriminde FEATURE_FLAGS='{"feed":true}' gibi JSON.
// Bozuk JSON hiçbir bayrağı açmaz. İstemci bilmediği bayrağı yok sayar.
const FLAGS = (() => {
  try {
    const parsed = JSON.parse(process.env.FEATURE_FLAGS || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    console.error('[config] FEATURE_FLAGS okunamadı, bütün bayraklar kapalı.');
    return {};
  }
})();

app.get('/config', apiLimiter, (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60').json({ flags: FLAGS });
});

app.use('/v1', apiLimiter, requireUser);

app.get('/v1/me', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.display_name AS "displayName",
              (SELECT count(*) FROM follows WHERE follower_id = $1) AS following,
              (SELECT count(*) FROM follows WHERE followee_id = $1) AS followers
         FROM users u WHERE u.id = $1`,
      [req.uid],
    );
    // Kullanıcı henüz yansımadıysa (yeni kayıt) 404 değil boş profil: istemci
    // bunu hata saymamalı.
    res.json(rows[0] ?? { id: req.uid, synced: false });
  } catch (error) {
    next(error);
  }
});

app.use((_req, res) => res.status(404).json({ error: 'not_found' }));
app.use((error, _req, res, _next) => {
  console.error('[api] hata:', error.message);
  res.status(500).json({ error: 'internal' });
});

const server = app.listen(PORT, HOST, () => console.log(`Bluma Akış servisi ${HOST}:${PORT}`));

// systemd stop/restart: açık istekleri bitir, havuzu kapat.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => server.close(() => void pool.end().finally(() => process.exit(0))));
}
