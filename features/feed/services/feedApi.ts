/**
 * Akış API uçları (docs/AKIS-API.md). Yalnız ağ: durum ve optimistic
 * güncellemeler feedActions.ts'te.
 */
import { FEED_API_URL } from '@/constants/config';
import { getAuth, getIdToken } from '@react-native-firebase/auth';
import type {
  EngagerKind, EngagerPage, FeedItem, FeedTab, MuteList, NewCount, NewPostInput, Page, Post, ReplyPolicy, ReplyThread, ReportQueueItem, ReportReason,
  TagHeader, TrendingTag,
} from '../types';
import { createFeedHttp } from './feedHttp';

const request = createFeedHttp({
  baseUrl: FEED_API_URL,
  getToken: async forceRefresh => {
    const user = getAuth().currentUser;
    return user ? getIdToken(user, forceRefresh) : null;
  },
});

type PageQuery = { cursor?: string | null; limit?: number };
const required = { auth: 'required' as const };
const enc = encodeURIComponent;
const RESOLVE_PATH = { post: 'posts', question: 'questions', premiere_message: 'premiere-messages' } as const;

export const feedApi = {
  /** `loadedAt`: skor sıralı listede en yeni öğe ilk sayfada olmayabilir; balon sorgusu bunu da kullanır. */
  async forYou(query: PageQuery): Promise<Page> {
    let loadedAt: string | null = null;
    const page = await request<Page>('GET', '/v1/feed/for-you', { query, onServerTime: iso => { loadedAt = iso; } });
    return { ...page, loadedAt };
  },
  following: (query: PageQuery) => request<Page>('GET', '/v1/feed/following', { query, ...required }),
  newCount: (tab: FeedTab, since: string) =>
    request<NewCount>('GET', '/v1/feed/new-count', { query: { tab, since }, ...required }),

  post: (id: string) => request<{ post: Post }>('GET', `/v1/posts/${enc(id)}`),
  replies: (id: string, query: PageQuery) =>
    request<Page<ReplyThread>>('GET', `/v1/posts/${enc(id)}/replies`, { query }),
  create: (input: NewPostInput) => request<{ post: Post }>('POST', '/v1/posts', { body: input, ...required }),
  remove: (id: string) => request<void>('DELETE', `/v1/posts/${enc(id)}`, required),
  setReplyPolicy: (id: string, replyPolicy: ReplyPolicy) =>
    request<void>('PATCH', `/v1/posts/${enc(id)}`, { body: { replyPolicy }, ...required }),
  react: (id: string, kind: 'like' | 'repost', on: boolean) =>
    request<{ active: boolean; count: number }>(on ? 'POST' : 'DELETE', `/v1/posts/${enc(id)}/${kind}`, required),
  /** Beğenenler / yeniden paylaşanlar: yalnız gönderinin yazarı (başkasına 403). */
  engagers: (id: string, kind: EngagerKind, query: PageQuery) =>
    request<EngagerPage>('GET', `/v1/posts/${enc(id)}/${kind}`, { query, ...required }),
  vote: (id: string, option: number) =>
    request<{ options: { label: string; votes: number }[]; totalVotes: number; myVote: number }>(
      'POST', `/v1/posts/${enc(id)}/vote`, { body: { option }, ...required }),

  trending: () => request<{ items: TrendingTag[] }>('GET', '/v1/tags/trending'),
  tag: (tag: string, query: PageQuery & { sort: 'popular' | 'new' }) =>
    request<Page & { tag?: TagHeader }>('GET', `/v1/tags/${enc(tag)}`, { query }),
  theories: (storyId: string, query: PageQuery & { filter?: string; chapterId?: string | null }) =>
    request<Page & { total: number; chapters?: { number: number; count: number }[] }>('GET', `/v1/stories/${enc(storyId)}/theories`, { query }),
  userPosts: (userId: string, query: PageQuery) =>
    request<Page<FeedItem>>('GET', `/v1/users/${enc(userId)}/posts`, { query }),

  mutes: () => request<MuteList>('GET', '/v1/mutes', required),
  mute: (target: { userId: string } | { tag: string }) =>
    request<unknown>('POST', '/v1/mutes', { body: target, ...required }),
  unmute: (target: { userId: string } | { tag: string }) =>
    request<void>('DELETE', '/v1/mutes', { query: target, ...required }),
  report: (postId: string, reason: ReportReason, note?: string) =>
    request<{ ok: true }>('POST', '/v1/reports', { body: { postId, reason, note }, ...required }),

  reportQueue: (query: PageQuery & { status?: 'open' | 'removed' | 'dismissed' }) =>
    request<Page<ReportQueueItem>>('GET', '/v1/admin/reports', { query, ...required }),
  /** Birleşik kuyruğun kararı (PR 4.12): gönderi, soru ya da prömiyer sohbeti mesajı. */
  resolveReports: (target: { kind: 'post' | 'question' | 'premiere_message'; id: string }, action: 'remove' | 'dismiss') =>
    request<{ resolved: number }>('POST', `/v1/admin/${RESOLVE_PATH[target.kind]}/${enc(target.id)}/resolve`,
      { body: { action }, ...required }),
};
