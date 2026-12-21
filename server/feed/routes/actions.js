// Yazma uçları (giriş zorunlu) ve moderasyon kuyruğu (admin).
import { Router } from 'express';
import { BadRequest, pageSize, postIdParam } from '../lib/cursor.js';
import { parseNewPost } from '../lib/validate.js';
import { createPost } from '../services/createPost.js';
import { deletePost, setReplyPolicy, toggle, vote } from '../services/engagement.js';
import { listEngagers } from '../services/engagers.js';
import { notifyPostCreated } from '../services/postNotices.js';
import { reportQueue, resolvePremiereReports } from '../services/adminReports.js';
import { listMutes, mute, report, resolveReports, unmute } from '../services/safety.js';
import { handle } from './handle.js';

const REPLY_POLICIES = ['everyone', 'following', 'mentioned'];

export function actionRoutes(pool, { requireUser, requireAdmin }, limits, { mediaOrigin, notifier, feedNotices = false }) {
  const router = Router();
  const user = [requireUser];

  router.post('/posts', ...user, limits.postBurst, limits.postHourly, handle(async (req, res) => {
    const input = parseNewPost(req.body, { mediaOrigin });
    const post = await createPost(pool, req.uid, input);
    res.status(201).json({ post });
    // FEED_NOTICES: yanıt / alıntı / bahsetme bildirimi yanıtı bekletmez; hata günlüğe düşer.
    if (feedNotices) {
      notifyPostCreated({ pool, notifier }, { postId: Number(post.id), replyToId: input.replyTo ?? null })
        .catch(error => console.error('[post-notices] yazılamadı:', error.message));
    }
  }));
  router.delete('/posts/:id', ...user, handle(async (req, res) => {
    await deletePost(pool, req.uid, postIdParam(req.params.id));
    res.status(204).end();
  }));
  router.patch('/posts/:id', ...user, handle(async (req, res) => {
    if (!REPLY_POLICIES.includes(req.body?.replyPolicy)) throw new BadRequest('bad_input');
    await setReplyPolicy(pool, req.uid, postIdParam(req.params.id), req.body.replyPolicy);
    res.status(204).end();
  }));

  for (const kind of ['like', 'repost']) {
    router.post(`/posts/:id/${kind}`, ...user, limits.react,
      handle(req => toggle(pool, req.uid, postIdParam(req.params.id), kind, true)));
    router.delete(`/posts/:id/${kind}`, ...user, limits.react,
      handle(req => toggle(pool, req.uid, postIdParam(req.params.id), kind, false)));
  }
  // Beğenenler / yeniden paylaşanlar: yalnız gönderinin yazarı (başkasına 403).
  for (const kind of ['likes', 'reposts']) {
    router.get(`/posts/:id/${kind}`, ...user, handle(req => listEngagers(pool, req.uid, postIdParam(req.params.id), kind,
      { cursor: req.query.cursor, limit: pageSize(req.query.limit) })));
  }
  router.post('/posts/:id/vote', ...user, limits.react, handle(req => {
    const option = req.body?.option;
    if (!Number.isInteger(option) || option < 0 || option > 3) throw new BadRequest('bad_option');
    return vote(pool, req.uid, postIdParam(req.params.id), option);
  }));

  router.get('/mutes', ...user, handle(req => listMutes(pool, req.uid)));
  router.post('/mutes', ...user, limits.mute, handle(async (req, res) => {
    res.status(201).json(await mute(pool, req.uid, req.body));
  }));
  // Gövdesiz DELETE'i destekleyen istemciler için sorgu parametresi de kabul edilir.
  router.delete('/mutes', ...user, limits.mute, handle(async (req, res) => {
    await unmute(pool, req.uid, req.body?.userId || req.body?.tag ? req.body : req.query);
    res.status(204).end();
  }));

  router.post('/reports', ...user, limits.report, handle(async (req, res) => {
    const { created } = await report(pool, req.uid, req.body);
    res.status(created ? 201 : 200).json({ ok: true });
  }));

  router.get('/admin/reports', requireAdmin, handle(req => reportQueue(pool, {
    status: ['open', 'removed', 'dismissed'].includes(req.query.status) ? req.query.status : 'open',
    cursor: req.query.cursor, limit: pageSize(req.query.limit),
  })));
  router.post('/admin/posts/:id/resolve', requireAdmin, handle(async req => {
    const postId = postIdParam(req.params.id);
    const { resolved, outcome, reporterIds } = await resolveReports(pool, req.uid, postId, req.body?.action);
    // Bildirim yanıtı bekletmez; yazılamazsa karar geçerli kalır, günlüğe düşer.
    notifier.reportResolved(reporterIds, outcome, String(postId))
      .catch(error => console.error('[moderation] şikâyet sonucu bildirimi yazılamadı:', error.message));
    return { resolved };
  }));
  // Birleşik kuyruğun sohbet şikâyeti kararı (PR 4.12). Soru kararı routes/questions.js.
  router.post('/admin/premiere-messages/:id/resolve', requireAdmin, handle(req =>
    resolvePremiereReports(pool, req.uid, postIdParam(req.params.id), req.body?.action)));

  return router;
}
