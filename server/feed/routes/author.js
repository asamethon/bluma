// Yazar tarafı uçları (v4 Faz 4). Sözleşme: docs/AKIS-API.md "Yazar (Faz 4)".
// Anket (`PUT /chapters/:id/poll`, `revealNext`, `poll_locked`) okuyucu uçlarında kalır (routes/reader.js).
import { Router } from 'express';
import { BadRequest } from '../lib/cursor.js';
import { recordFinish, soundtrack } from '../services/authorReads.js';
import { handle } from './handle.js';

export const idParam = value => {
  const id = String(value ?? '');
  if (!id || id.length > 128 || !/^[A-Za-z0-9_-]+$/.test(id)) throw new BadRequest('bad_id');
  return id;
};

export function authorRoutes(pool, { requireUser, optionalUser }, limits, { flags = {} } = {}) {
  const router = Router();

  router.post('/chapters/:chapterId/finish', requireUser, limits.react, handle(req => recordFinish(
    pool, req.uid, idParam(req.params.chapterId), idParam(req.body?.storyId), { premiere: flags.premiere === true })));
  router.get('/stories/:storyId/soundtrack', optionalUser,
    handle(req => soundtrack(pool, req.uid, idParam(req.params.storyId))));

  return router;
}
