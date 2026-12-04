// Okuma uçları. Girişsiz (misafir) de çalışır, Takip ve new-count hariç.
import { Router } from 'express';
import { pageSize, postIdParam, BadRequest } from '../lib/cursor.js';
import { normalizeTag } from '../lib/text.js';
import { following, forYou, newCount } from '../services/feeds.js';
import { getPost, getReplies, getTheories, getUserPosts } from '../services/reads.js';
import { tagPage, trending } from '../services/tags.js';
import { handle } from './handle.js';

const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const idParam = raw => (ID_RE.test(raw) ? raw : (() => { throw new BadRequest('bad_id'); })());
const page = req => ({ cursor: req.query.cursor, limit: pageSize(req.query.limit) });

export function feedRoutes(pool, { optionalUser, requireUser }) {
  const router = Router();

  router.get('/feed/for-you', optionalUser, handle(req => forYou(pool, req.uid, page(req))));
  router.get('/feed/following', requireUser, handle(req => following(pool, req.uid, page(req))));
  router.get('/feed/new-count', requireUser, handle(req => {
    const tab = req.query.tab === 'following' ? 'following' : 'for_you';
    return newCount(pool, req.uid, { tab, since: String(req.query.since ?? '') });
  }));

  router.get('/posts/:id', optionalUser, handle(req => getPost(pool, req.uid, postIdParam(req.params.id))));
  router.get('/posts/:id/replies', optionalUser,
    handle(req => getReplies(pool, req.uid, postIdParam(req.params.id), page(req))));

  router.get('/tags/trending', optionalUser, handle(req => trending(pool, req.uid)));
  router.get('/tags/:tag', optionalUser, handle(req => {
    const tag = normalizeTag(req.params.tag);
    if (!tag) throw new BadRequest('bad_tag');
    return tagPage(pool, req.uid, tag, { sort: req.query.sort === 'new' ? 'new' : 'popular', ...page(req) });
  }));

  router.get('/stories/:storyId/theories', optionalUser, handle(req => {
    const filter = ['author_liked', 'most_discussed'].includes(req.query.filter) ? req.query.filter : 'all';
    const chapterId = req.query.chapterId ? idParam(String(req.query.chapterId)) : null;
    return getTheories(pool, req.uid, idParam(req.params.storyId), { filter, chapterId, ...page(req) });
  }));

  router.get('/users/:id/posts', optionalUser,
    handle(req => getUserPosts(pool, req.uid, idParam(req.params.id), page(req))));

  return router;
}
