// Sadık Okur uçları (v4 Faz 4, PR 4.11). Sözleşme: docs/AKIS-API.md "Sadık Okurlar".
// `loyalReaders` bayrağının arkasında: kapalıyken 404 loyal_readers_disabled (gecelik iş
// bayraktan bağımsız hesaplar, yalnız bildirim göndermez).
import { Router } from 'express';
import { loyalReaders, userBadges } from '../services/loyalReads.js';
import { idParam } from './author.js';
import { handle } from './handle.js';

export function loyalRoutes(pool, { optionalUser }, { flags = {} } = {}) {
  const router = Router();
  const enabled = (_req, res, next) => (flags.loyalReaders === true
    ? next() : res.status(404).json({ error: 'loyal_readers_disabled' }));

  router.get('/stories/:storyId/loyal-readers', enabled, optionalUser,
    handle(req => loyalReaders(pool, req.uid ?? null, idParam(req.params.storyId))));
  router.get('/users/:userId/badges', enabled, optionalUser,
    handle(req => userBadges(pool, req.uid ?? null, idParam(req.params.userId))));

  return router;
}
