/**
 * Akış aksiyonları: liste yükleme, optimistic beğeni/paylaşım/oy, gönderi
 * oluşturma ve silme, sessize alma, şikâyet. Store'a store.dispatch ile yazar.
 * Kullanıcı aksiyonları anında ekrana yansır, istek arka planda gider,
 * hata olursa geri alınır (CLAUDE.md, Firestore kuralları ile aynı ilke).
 */
import { store } from '@/store';
import {
  type LoadMode, listFailed, listReceived, listRequested, listKeysRestored, newCountReceived, pollSet,
  pollWithVote, postPrepended, postUpserted, postsRemoved, reactionApplied, reactionSettled,
} from '@/store/slices/feedSlice';
import { logger } from '@/utils/logger';
import type { FeedTab, NewPostInput, Page, Post, ReportReason } from '../types';
import { listKeys } from '../utils/listKeys';
import { createReactionQueue } from '../utils/reactionQueue';
import { feedApi } from './feedApi';
import { FeedApiError } from './feedHttp';

const errorCode = (error: unknown) => (error instanceof FeedApiError ? error.code : 'unknown');

/** Listelerden optimistic düşür, isteği at; hata olursa listeleri geri koy ve hatayı ilet. */
async function removeThen(removal: Parameters<typeof postsRemoved>[0], send: () => Promise<unknown>) {
  const lists = store.getState().feed.lists;
  const snapshot = Object.fromEntries(Object.entries(lists).map(([name, list]) => [name, list.keys]));
  store.dispatch(postsRemoved(removal));
  try {
    await send();
  } catch (error) {
    store.dispatch(listKeysRestored(snapshot));
    throw error;
  }
}
const VIEWER_KEY = { like: 'liked', repost: 'reposted' } as const;

/** Bir listeyi yükler. Aynı liste zaten yükleniyorsa ya da bittiyse "more" yok sayılır. */
async function loadList(list: string, fetchPage: (cursor: string | null) => Promise<Page>, mode: LoadMode) {
  const current = store.getState().feed.lists[list];
  if (mode === 'more' && (!current || current.exhausted || current.status !== 'idle')) return;
  if (mode !== 'more' && (current?.status === 'loading' || current?.status === 'refreshing')) return;
  store.dispatch(listRequested({ list, mode }));
  try {
    const page = await fetchPage(mode === 'more' ? current?.cursor ?? null : null);
    store.dispatch(listReceived({ list, mode, page }));
  } catch (error) {
    logger.debug(`[feed] ${list} yüklenemedi:`, error);
    store.dispatch(listFailed({ list, error: errorCode(error) }));
  }
}

const reactions = createReactionQueue({
  send: (postId, kind, on) => feedApi.react(postId, kind, on),
  settled: (postId, kind, result) => store.dispatch(reactionSettled({ postId, kind, ...result })),
  failed: (postId, kind, wanted, error) => {
    logger.debug(`[feed] ${kind} geri alındı:`, error);
    store.dispatch(reactionApplied({ postId, kind, on: !wanted }));
    // Gönderi artık yoksa (silindi, engel) listelerden de düşsün.
    if (error instanceof FeedApiError && error.status === 404) store.dispatch(postsRemoved({ postIds: [postId] }));
  },
});

export const feedActions = {
  loadList,

  /** Beğen / beğeniyi geri al (kind: like) ya da yeniden paylaş (kind: repost). */
  toggleReaction(postId: string, kind: 'like' | 'repost') {
    const post = store.getState().feed.posts[postId];
    if (!post) return;
    const on = !post.viewer[VIEWER_KEY[kind]];
    store.dispatch(reactionApplied({ postId, kind, on }));
    void reactions.want(postId, kind, on);
  },

  /** Ankete oy: anında sonuç çubukları, hata olursa oy öncesine döner. */
  async vote(postId: string, option: number) {
    const poll = store.getState().feed.posts[postId]?.poll;
    if (!poll || poll.closed || poll.myVote !== null) return;
    store.dispatch(pollSet({ postId, poll: pollWithVote(poll, option) }));
    try {
      const result = await feedApi.vote(postId, option);
      store.dispatch(pollSet({ postId, poll: { ...poll, ...result } }));
    } catch (error) {
      logger.debug('[feed] oy geri alındı:', error);
      store.dispatch(pollSet({ postId, poll }));
    }
  },

  /** Gönderi ya da yanıt. Kendi gönderin Takip ve Senin İçin'in başına eklenir. */
  async createPost(input: NewPostInput): Promise<Post> {
    const { post } = await feedApi.create(input);
    if (input.replyTo) {
      const posts = store.getState().feed.posts;
      for (const id of new Set([post.parentId, post.rootId])) {
        const ancestor = id ? posts[id] : undefined;
        if (ancestor) store.dispatch(postUpserted({ ...ancestor, counts: { ...ancestor.counts, replies: ancestor.counts.replies + 1 } }));
      }
    } else {
      store.dispatch(postPrepended({ list: listKeys.following, post }));
      store.dispatch(postPrepended({ list: listKeys.forYou, post }));
    }
    return post;
  },

  /** Silme: listelerden hemen düşer; hata olursa listeler eski hâline döner. */
  deletePost: (postId: string) => removeThen({ postIds: [postId] }, () => feedApi.remove(postId)),

  /** Sessize alma onaysız ve anında; "Geri al" (5 sn) unmute ile, liste yenilenince döner. */
  muteUser: (userId: string) => removeThen({ authorId: userId }, () => feedApi.mute({ userId })),
  unmuteUser: (userId: string) => feedApi.unmute({ userId }),
  muteTag: (tag: string) => removeThen({ tag }, () => feedApi.mute({ tag })),
  unmuteTag: (tag: string) => feedApi.unmute({ tag }),

  report: (postId: string, reason: ReportReason, note?: string) => feedApi.report(postId, reason, note),

  /** Balon sayısı: listedeki en yeni öğeden bu yana. Hata sessizce yutulur (bir sonraki yoklama). */
  async refreshNewCount(tab: FeedTab, list: string) {
    const since = store.getState().feed.lists[list]?.newestAt;
    if (!since) return;
    try {
      store.dispatch(newCountReceived({ tab, value: await feedApi.newCount(tab, since) }));
    } catch (error) {
      logger.debug('[feed] new-count alınamadı:', error);
    }
  },
};
