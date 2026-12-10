// Okuyucu uçları (v4 Faz 3). Sözleşme: docs/AKIS-API.md "Okuyucu (Faz 3)".
import { Router } from 'express';
import { BadRequest } from '../lib/cursor.js';
import { deletePoll, getPoll, parsePoll, putPoll, setPollNotify, votePoll } from '../services/chapterPolls.js';
import { HttpError } from '../services/createPost.js';
import { getNextChapter, setReminder } from '../services/nextChapter.js';
import { beat, leave, parseStoryIds } from '../services/presence.js';
import { handle } from './handle.js';

const idParam = value => {
  const id = String(value ?? '');
  if (!id || id.length > 128 || !/^[A-Za-z0-9_-]+$/.test(id)) throw new BadRequest('bad_id');
  return id;
};

const trackParam = value => {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new BadRequest('bad_track');
  return id;
};

export function readerRoutes(pool, { requireUser, optionalUser }, limits, { songs, presenceCounts }) {
  const router = Router();

  router.get('/songs/:trackId/youtube', requireUser, handle(async (req, res) => {
    if (!songs.enabled) throw new HttpError(503, 'youtube_disabled');
    let result;
    try {
      result = await songs.find(trackParam(req.params.trackId));
    } catch (error) {
      if (error instanceof BadRequest || error instanceof HttpError) throw error;
      console.error('[youtube] eşleştirme başarısız:', error.message);
      throw new HttpError(502, 'upstream');
    }
    if (result.status === 'matched') return { videoId: result.videoId };
    if (result.status === 'no_match') throw new HttpError(404, 'no_match');
    res.status(202).json({ status: 'queued' });
    return undefined;
  }));

  router.get('/chapters/:chapterId/poll', optionalUser, handle(req => getPoll(
    pool, req.uid, idParam(req.params.chapterId), req.query.storyId ? idParam(req.query.storyId) : null)));
  router.post('/chapters/:chapterId/poll/vote', requireUser, limits.react, handle(req => {
    const option = req.body?.option;
    if (!Number.isInteger(option) || option < 0 || option > 3) throw new BadRequest('bad_option');
    return votePoll(pool, req.uid, idParam(req.params.chapterId), option);
  }));
  router.post('/chapters/:chapterId/poll/notify', requireUser, limits.react,
    handle(req => setPollNotify(pool, req.uid, idParam(req.params.chapterId), true)));
  router.delete('/chapters/:chapterId/poll/notify', requireUser, limits.react,
    handle(req => setPollNotify(pool, req.uid, idParam(req.params.chapterId), false)));
  router.put('/chapters/:chapterId/poll', requireUser, limits.postBurst,
    handle(req => putPoll(pool, req.uid, idParam(req.params.chapterId), parsePoll(req.body))));
  router.delete('/chapters/:chapterId/poll', requireUser, handle(async (req, res) => {
    await deletePoll(pool, req.uid, idParam(req.params.chapterId));
    res.status(204).end();
  }));

  router.get('/stories/:storyId/next-chapter', optionalUser,
    handle(req => getNextChapter(pool, req.uid, idParam(req.params.storyId))));
  router.post('/stories/:storyId/next-chapter/remind', requireUser, limits.react,
    handle(req => setReminder(pool, req.uid, idParam(req.params.storyId), true)));
  router.delete('/stories/:storyId/next-chapter/remind', requireUser, limits.react,
    handle(req => setReminder(pool, req.uid, idParam(req.params.storyId), false)));

  router.get('/presence', optionalUser, limits.read, handle(req => presenceCounts(pool, parseStoryIds(req.query.storyIds))));
  router.post('/presence/:storyId', requireUser, limits.presence, handle(async (req, res) => {
    await beat(pool, req.uid, idParam(req.params.storyId));
    res.status(204).end();
  }));
  router.delete('/presence/:storyId', requireUser, limits.presence, handle(async (req, res) => {
    await leave(pool, req.uid, idParam(req.params.storyId));
    res.status(204).end();
  }));

  return router;
}
