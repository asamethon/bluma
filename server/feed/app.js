// Express uygulaması. index.js gerçek token doğrulayıcıyla dinler; testler
// aynı uygulamayı sahte doğrulayıcıyla kurar (test/helpers.js).
//
//   GET /health   → 200 { ok: true, ... } | 503 (Postgres yok ya da sync durmuş)
//   GET /config   → { flags: {...} } uzak bayraklar (herkese açık, kimliksiz)
//   /v1/...       → Akış API'si; sözleşme: docs/AKIS-API.md
import express from 'express';
import { createAuth } from './auth.js';
import { readHealth } from './health.js';
import { createLimits } from './limits.js';
import { actionRoutes } from './routes/actions.js';
import { authorRoutes } from './routes/author.js';
import { feedRoutes } from './routes/feed.js';
import { handle } from './routes/handle.js';
import { loyalRoutes } from './routes/loyal.js';
import { premiereRoutes } from './routes/premiere.js';
import { questionRoutes } from './routes/questions.js';
import { readerRoutes } from './routes/reader.js';
import { createPresenceCounter } from './services/presence.js';
import { noopNotifier } from './services/reportNotices.js';

// Yalnız medya servisinin döndürdüğü adresler (NSFW kapısından geçmiş).
const DEFAULT_MEDIA_ORIGIN = 'https://blumaimg.d4tecompany.com/';

const DISABLED_SONGS = { enabled: false };

export function createApp({
  pool, verifyClaims, flags = {}, mediaOrigin = DEFAULT_MEDIA_ORIGIN, limitScale = 1, notifier = noopNotifier,
  songs = DISABLED_SONGS, firestore, noticeAllowlist = null, feedNotices = false,
}) {
  const auth = createAuth(verifyClaims);
  const limits = createLimits(limitScale);
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/health', async (_req, res) => {
    const health = await readHealth(pool, flags);
    res.status(health.ok ? 200 : 503).json(health);
  });

  app.get('/config', limits.read, (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60').json({ flags });
  });

  app.use('/v1', limits.read);

  app.get('/v1/me', auth.requireUser, handle(async req => {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.display_name AS "displayName",
              (SELECT count(*) FROM follows WHERE follower_id = $1) AS following,
              (SELECT count(*) FROM follows WHERE followee_id = $1) AS followers
         FROM users u WHERE u.id = $1`,
      [req.uid],
    );
    // Kullanıcı henüz yansımadıysa (yeni kayıt) 404 değil boş profil.
    return rows[0] ?? { id: req.uid, synced: false };
  }));

  app.use('/v1', feedRoutes(pool, auth));
  app.use('/v1', actionRoutes(pool, auth, limits, { mediaOrigin, notifier, feedNotices }));
  app.use('/v1', readerRoutes(pool, auth, limits, { songs, presenceCounts: createPresenceCounter() }));
  app.use('/v1', authorRoutes(pool, auth, limits, { flags, firestore, notifier, noticeAllowlist }));
  app.use('/v1', premiereRoutes(pool, auth, limits, { flags }));
  app.use('/v1', questionRoutes(pool, auth, limits, { flags, notifier, noticeAllowlist }));
  app.use('/v1', loyalRoutes(pool, auth, { flags }));

  app.use((_req, res) => res.status(404).json({ error: 'not_found' }));
  app.use((error, _req, res, _next) => {
    if (error?.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad_json' });
    console.error('[api] hata:', error.message);
    return res.status(500).json({ error: 'internal' });
  });
  return app;
}
