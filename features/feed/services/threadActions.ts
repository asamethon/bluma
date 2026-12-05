import { store } from '@/store';
import { postsUpserted } from '@/store/slices/feedSlice';
import {
  replyAdded, subRepliesReceived, threadFailed, threadPostSet, threadReceived, threadRequested,
} from '@/store/slices/feedThreadSlice';
import { logger } from '@/utils/logger';
import type { Post, ReplyThread } from '../types';
import { feedApi } from './feedApi';
import { FeedApiError } from './feedHttp';

const flatten = (threads: ReplyThread[]): Post[] => threads.flatMap(t => [t.post, ...t.replies]);

/** Gönderi detayı: kök gönderi + yanıt ağacı (doğrudan yanıtlar, her birinin altında ilk alt yanıtlar). */
export const threadActions = {
  async loadPost(postId: string) {
    if (!store.getState().feed.posts[postId]) store.dispatch(threadPostSet({ rootId: postId, post: 'loading' }));
    try {
      const { post } = await feedApi.post(postId);
      store.dispatch(postsUpserted([post]));
      store.dispatch(threadPostSet({ rootId: postId, post: 'ready' }));
    } catch (error) {
      const missing = error instanceof FeedApiError && (error.status === 404 || error.status === 403);
      store.dispatch(threadPostSet({ rootId: postId, post: missing ? 'missing' : 'error' }));
    }
  },

  async loadReplies(postId: string, more = false) {
    const thread = store.getState().feedThreads[postId];
    if (more && (!thread?.cursor || thread.status !== 'idle')) return;
    store.dispatch(threadRequested({ rootId: postId, more }));
    try {
      const page = await feedApi.replies(postId, { cursor: more ? thread?.cursor : null });
      store.dispatch(postsUpserted(flatten(page.items)));
      store.dispatch(threadReceived({
        rootId: postId,
        more,
        page: {
          entries: page.items.map(t => ({ postId: t.post.id, replyIds: t.replies.map(r => r.id), more: t.moreReplies })),
          cursor: page.nextCursor,
        },
      }));
    } catch (error) {
      logger.debug('[feed] yanıtlar alınamadı:', error);
      store.dispatch(threadFailed({ rootId: postId }));
    }
  },

  /** "N yanıt daha": dalın bütün alt yanıtları (alt yanıtın alt yanıtı olmaz, derinlik 2). */
  async loadSubReplies(rootId: string, parentId: string) {
    try {
      const page = await feedApi.replies(parentId, {});
      const posts = flatten(page.items);
      store.dispatch(postsUpserted(posts));
      const entry = store.getState().feedThreads[rootId]?.entries.find(e => e.postId === parentId);
      const known = new Set([...(entry?.replyIds ?? []), ...posts.map(p => p.id)]);
      const total = store.getState().feed.posts[parentId]?.counts.replies ?? known.size;
      store.dispatch(subRepliesReceived({ rootId, parentId, ids: posts.map(p => p.id), more: Math.max(0, total - known.size) }));
    } catch (error) {
      logger.debug('[feed] alt yanıtlar alınamadı:', error);
    }
  },

  /** Kendi yanıtın detayda anında görünür. */
  replyCreated(post: Post) {
    if (!post.rootId || !post.parentId) return;
    store.dispatch(postsUpserted([post]));
    store.dispatch(replyAdded({ rootId: post.rootId, parentId: post.parentId, postId: post.id }));
  },
};
