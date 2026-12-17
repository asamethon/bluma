// Yazara Sor uçları (v4 Faz 4, PR 4.10). Sözleşme: docs/AKIS-API.md "Yazara Sor".
// Kullanıcı uçları `questions` bayrağının arkasında: kapalıyken 404 questions_disabled
// (sunucu tarafı kapı). Admin uçları bayraktan bağımsız (eski şikâyetler kapatılabilsin).
import { Router } from 'express';
import { pageSize, postIdParam } from '../lib/cursor.js';
import { questionReportQueue, resolveQuestionReports } from '../services/questionAdmin.js';
import { askQuestion, boxView, getSettings, parseQuestion, putSettings } from '../services/questionBox.js';
import { answerQuestion, deleteQuestion, inbox, parseAnswer, reportQuestion } from '../services/questionInbox.js';
import { idParam } from './author.js';
import { handle } from './handle.js';

export function questionRoutes(pool, { requireUser, optionalUser, requireAdmin }, limits,
  { flags = {}, notifier, noticeAllowlist = null }) {
  const router = Router();
  const enabled = (_req, res, next) => (flags.questions === true
    ? next() : res.status(404).json({ error: 'questions_disabled' }));

  router.get('/users/:userId/question-box', enabled, optionalUser,
    handle(req => boxView(pool, req.uid, idParam(req.params.userId))));
  router.post('/users/:userId/questions', enabled, requireUser, limits.postBurst, limits.postHourly,
    handle(async (req, res) => {
      const result = await askQuestion(pool, notifier, req.uid, idParam(req.params.userId), parseQuestion(req.body),
        { noticeAllowlist });
      res.status(201).json(result);
    }));

  router.get('/me/question-settings', enabled, requireUser, handle(req => getSettings(pool, req.uid)));
  router.put('/me/question-settings', enabled, requireUser, limits.react,
    handle(req => putSettings(pool, req.uid, req.body)));

  router.use('/questions', enabled, requireUser);
  router.get('/questions/inbox', handle(req => inbox(pool, req.uid, {
    status: req.query.status === 'answered' ? 'answered' : 'pending',
    cursor: req.query.cursor, limit: pageSize(req.query.limit),
  })));
  router.post('/questions/:id/answer', limits.postBurst, limits.postHourly, handle(async (req, res) => {
    const result = await answerQuestion(pool, notifier, req.uid, postIdParam(req.params.id), parseAnswer(req.body));
    res.status(201).json(result);
  }));
  router.delete('/questions/:id', limits.react, handle(async (req, res) => {
    await deleteQuestion(pool, req.uid, postIdParam(req.params.id));
    res.status(204).end();
  }));
  router.post('/questions/:id/report', limits.report, handle(async (req, res) => {
    const { created } = await reportQuestion(pool, req.uid, postIdParam(req.params.id), req.body);
    res.status(created ? 201 : 200).json({ ok: true });
  }));

  router.get('/admin/question-reports', requireAdmin, handle(req => questionReportQueue(pool, {
    status: ['open', 'removed', 'dismissed'].includes(req.query.status) ? req.query.status : 'open',
    cursor: req.query.cursor, limit: pageSize(req.query.limit),
  })));
  router.post('/admin/questions/:id/resolve', requireAdmin,
    handle(req => resolveQuestionReports(pool, req.uid, postIdParam(req.params.id), req.body?.action)));

  return router;
}
