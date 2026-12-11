// Prömiyer odası uçları (v4 Faz 4, PR 4.8). Sözleşme: docs/AKIS-API.md "Prömiyer (Faz 4)".
// Hepsi `premiere` bayrağının arkasında: kapalıyken 404 premiere_disabled (sunucu tarafı kapı).
import { Router } from 'express';
import { deleteMessage, listMessages, parseMessage, postMessage, reportMessage, roomView } from '../services/premiereMessages.js';
import { createRoomCounter } from '../services/premieres.js';
import { summaryView } from '../services/premiereSummary.js';
import { idParam } from './author.js';
import { handle } from './handle.js';

export function premiereRoutes(pool, { requireUser }, limits, { flags = {}, counter = createRoomCounter() } = {}) {
  const router = Router();
  const enabled = (_req, res, next) => (flags.premiere === true
    ? next() : res.status(404).json({ error: 'premiere_disabled' }));
  const room = req => idParam(req.params.chapterId);

  router.use('/premieres', enabled, requireUser);
  router.get('/premieres/:chapterId', handle(req => roomView(pool, req.uid, room(req), counter)));
  router.get('/premieres/:chapterId/messages', handle(req => listMessages(
    pool, req.uid, room(req), req.query.after, counter)));
  router.post('/premieres/:chapterId/messages', limits.premiereBurst, limits.premiereMinute, handle(async (req, res) => {
    const result = await postMessage(pool, req.uid, room(req), parseMessage(req.body), counter);
    res.status(201).json(result);
  }));
  router.delete('/premieres/:chapterId/messages/:messageId', limits.react, handle(async (req, res) => {
    await deleteMessage(pool, req.uid, room(req), req.params.messageId);
    res.status(204).end();
  }));
  router.post('/premieres/:chapterId/messages/:messageId/report', limits.report, handle(async (req, res) => {
    const { created } = await reportMessage(pool, req.uid, room(req), req.params.messageId, req.body);
    res.status(created ? 201 : 200).json({ ok: true });
  }));
  router.get('/premieres/:chapterId/summary', handle(req => summaryView(pool, req.uid, room(req))));

  return router;
}
