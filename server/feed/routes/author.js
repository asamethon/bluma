// Yazar tarafı uçları (v4 Faz 4). Sözleşme: docs/AKIS-API.md "Yazar (Faz 4)".
// Anket (`PUT /chapters/:id/poll`, `revealNext`, `poll_locked`) okuyucu uçlarında kalır (routes/reader.js).
import { Router } from 'express';
import { BadRequest } from '../lib/cursor.js';
import { recordFinish, soundtrack } from '../services/authorReads.js';
import { publishScheduledNow } from '../services/scheduledPublish.js';
import { handle } from './handle.js';

export const idParam = value => {
  const id = String(value ?? '');
  if (!id || id.length > 128 || !/^[A-Za-z0-9_-]+$/.test(id)) throw new BadRequest('bad_id');
  return id;
};

/**
 * context: { flags, firestore (Admin Firestore'u döndüren fonksiyon), notifier, noticeAllowlist }. "Şimdi yayınla"
 * `scheduledPublish` bayrağının arkasında: kapalıyken 404 (dakikalık işle aynı acil kapatma).
 */
export function authorRoutes(pool, { requireUser, optionalUser }, limits,
  { flags = {}, firestore, notifier, noticeAllowlist = null } = {}) {
  const router = Router();
  const scheduled = (_req, res, next) => (flags.scheduledPublish === true && firestore
    ? next() : res.status(404).json({ error: 'not_found' }));

  router.post('/scheduled/:chapterId/publish-now', scheduled, requireUser, limits.react, handle(req => publishScheduledNow(
    { pool, firestore: firestore(), notifier, flags, noticeAllowlist }, req.uid, idParam(req.body?.storyId), idParam(req.params.chapterId))));

  router.post('/chapters/:chapterId/finish', requireUser, limits.react, handle(req => recordFinish(
    pool, req.uid, idParam(req.params.chapterId), idParam(req.body?.storyId), { premiere: flags.premiere === true })));
  router.get('/stories/:storyId/soundtrack', optionalUser,
    handle(req => soundtrack(pool, req.uid, idParam(req.params.storyId))));

  return router;
}
