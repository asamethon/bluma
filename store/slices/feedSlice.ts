import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { BoardPost, FeedItem, FeedPoll, FeedTab, FeedUser, NewCount, Page, Post } from '@/features/feed/types';

/**
 * Akış durumu, normalleştirilmiş: gönderi tek yerde (`posts`), listeler
 * yalnız öğe anahtarı tutar. Aynı gönderi Senin İçin, Takip ve detayda
 * görünse de beğeni tek yerde değişir.
 *
 * Liste anahtarları: 'forYou', 'following', `tag:<etiket>:<sıra>`,
 * `theories:<hikâye>:<süzgeç>`, `user:<uid>` (features/feed/utils/listKeys.ts).
 */
export type ItemMeta =
  | { type: 'post'; postId: string }
  | { type: 'repost'; postId: string; by: FeedUser; others: number; at: string }
  | { type: 'board'; board: BoardPost };

export type ListStatus = 'idle' | 'loading' | 'refreshing' | 'loadingMore' | 'error';
export type LoadMode = 'initial' | 'refresh' | 'more';

export interface ListState {
  keys: string[];
  cursor: string | null;
  status: ListStatus;
  error: string | null;
  /** Son sayfa geldi (nextCursor null). */
  exhausted: boolean;
  /** Listedeki en yeni öğenin zamanı. */
  newestAt: string | null;
  /** Listenin baştan yüklendiği / yenilendiği an (sunucu saati); sonraki sayfalar değiştirmez. */
  loadedAt: string | null;
}

interface FeedState {
  posts: Record<string, Post>;
  items: Record<string, ItemMeta>;
  lists: Record<string, ListState>;
  newCounts: Partial<Record<FeedTab, NewCount>>;
  /** Sekme listesi kaydırılmış mı: başındaysa yeni gönderiler balonsuz, sessizce eklenir. */
  scrolled: Partial<Record<FeedTab, boolean>>;
}

const initialState: FeedState = { posts: {}, items: {}, lists: {}, newCounts: {}, scrolled: {} };

export const emptyList: ListState = {
  keys: [], cursor: null, status: 'idle', error: null, exhausted: false, newestAt: null, loadedAt: null,
};

/**
 * new-count'un `since`'i: en yeni öğe ile yükleme anının büyüğü. Skor sıralı
 * listede en yeni olay kartı ilk sayfanın dışında kalabilir; yalnız `newestAt`
 * kullanılsa balon her yenilemeden sonra geri gelirdi.
 */
export const newSince = ({ newestAt, loadedAt }: ListState) =>
  (newestAt && loadedAt && loadedAt > newestAt ? loadedAt : newestAt);

const itemTime = (item: FeedItem) =>
  item.type === 'repost' ? item.at : item.type === 'board' ? item.board.createdAt : item.post.createdAt;

const toMeta = (item: FeedItem): ItemMeta =>
  item.type === 'post' ? { type: 'post', postId: item.post.id }
    : item.type === 'repost' ? { type: 'repost', postId: item.post.id, by: item.by, others: item.others ?? 0, at: item.at }
      : { type: 'board', board: item.board };

const metaPostId = (meta: ItemMeta | undefined) => (meta && meta.type !== 'board' ? meta.postId : null);

const COUNT_KEY = { like: 'likes', repost: 'reposts' } as const;
const VIEWER_KEY = { like: 'liked', repost: 'reposted' } as const;

const feedSlice = createSlice({
  name: 'feed',
  initialState,
  reducers: {
    listRequested(state, action: PayloadAction<{ list: string; mode: LoadMode }>) {
      const list = (state.lists[action.payload.list] ??= { ...emptyList });
      list.status = action.payload.mode === 'more' ? 'loadingMore'
        : action.payload.mode === 'refresh' ? 'refreshing' : 'loading';
      list.error = null;
    },
    listReceived(state, action: PayloadAction<{ list: string; mode: LoadMode; page: Page }>) {
      const { list: name, mode, page } = action.payload;
      const list = (state.lists[name] ??= { ...emptyList });
      for (const item of page.items) {
        if (item.type !== 'board') state.posts[item.post.id] = item.post;
        state.items[item.key] = toMeta(item);
      }
      // Aynı gönderi listede bir kez: sayfalar arasında ya da sayfa içinde ikinci
      // kez gelen (aynı post id'li) öğe atlanır; ilk görünen (daha yeni) kalır.
      const keep = mode === 'more' ? list.keys : [];
      const seenKeys = new Set(keep);
      const seenPosts = new Set(keep.map(key => metaPostId(state.items[key])).filter(Boolean));
      const incoming = page.items.filter(item => {
        const postId = item.type === 'board' ? null : item.post.id;
        if (seenKeys.has(item.key) || (postId && seenPosts.has(postId))) return false;
        seenKeys.add(item.key);
        if (postId) seenPosts.add(postId);
        return true;
      }).map(item => item.key);
      list.keys = mode === 'more' ? [...list.keys, ...incoming] : incoming;
      // ISO zamanları metin olarak karşılaştırılabilir. Yenilemede baştan hesaplanır.
      list.newestAt = page.items.map(itemTime).reduce<string | null>(
        (max, time) => (!max || time > max ? time : max), mode === 'more' ? list.newestAt : null);
      if (mode !== 'more') list.loadedAt = page.loadedAt ?? null;
      list.cursor = page.nextCursor;
      list.exhausted = !page.nextCursor;
      list.status = 'idle';
      list.error = null;
    },
    listFailed(state, action: PayloadAction<{ list: string; error: string }>) {
      const list = (state.lists[action.payload.list] ??= { ...emptyList });
      list.status = 'error';
      list.error = action.payload.error;
    },
    postUpserted(state, action: PayloadAction<Post>) {
      state.posts[action.payload.id] = action.payload;
    },
    postsUpserted(state, action: PayloadAction<Post[]>) {
      for (const post of action.payload) state.posts[post.id] = post;
    },
    /** Yeni gönderiyi listenin başına koyar (kendi gönderin anında görünür). */
    postPrepended(state, action: PayloadAction<{ list: string; post: Post }>) {
      const { post } = action.payload;
      const key = `p:${post.id}`;
      state.posts[post.id] = post;
      state.items[key] = { type: 'post', postId: post.id };
      const list = (state.lists[action.payload.list] ??= { ...emptyList });
      list.keys = [key, ...list.keys.filter(existing => existing !== key)];
    },
    /** Silme, sessize alma, engelleme: listelerden düşürür. */
    postsRemoved(state, action: PayloadAction<{ postIds?: string[]; authorId?: string; tag?: string }>) {
      const ids = new Set(action.payload.postIds ?? []);
      const { authorId, tag } = action.payload;
      const drop = (key: string) => {
        const meta = state.items[key];
        const postId = metaPostId(meta);
        const post = postId ? state.posts[postId] : undefined;
        if (postId && ids.has(postId)) return true;
        if (post && ((authorId && post.author.id === authorId) || (tag && post.tags.includes(tag)))) return true;
        if (meta?.type === 'repost' && authorId && meta.by.id === authorId) return true;
        return meta?.type === 'board' && !!authorId && meta.board.author.id === authorId;
      };
      for (const list of Object.values(state.lists)) list.keys = list.keys.filter(key => !drop(key));
    },
    /** Başarısız silme/sessize almadan sonra listelerin önceki hâli. */
    listKeysRestored(state, action: PayloadAction<Record<string, string[]>>) {
      for (const [name, keys] of Object.entries(action.payload)) {
        if (state.lists[name]) state.lists[name].keys = keys;
      }
    },
    /** Optimistic beğeni / yeniden paylaşım: sayaç yalnız durum değişirse oynar. */
    reactionApplied(state, action: PayloadAction<{ postId: string; kind: 'like' | 'repost'; on: boolean }>) {
      const { postId, kind, on } = action.payload;
      const post = state.posts[postId];
      if (!post || post.viewer[VIEWER_KEY[kind]] === on) return;
      post.viewer[VIEWER_KEY[kind]] = on;
      post.counts[COUNT_KEY[kind]] = Math.max(post.counts[COUNT_KEY[kind]] + (on ? 1 : -1), 0);
    },
    /** Sunucunun son sözü: durum ve sayaç. */
    reactionSettled(state, action: PayloadAction<{ postId: string; kind: 'like' | 'repost'; active: boolean; count: number }>) {
      const { postId, kind, active, count } = action.payload;
      const post = state.posts[postId];
      if (!post) return;
      post.viewer[VIEWER_KEY[kind]] = active;
      post.counts[COUNT_KEY[kind]] = count;
    },
    pollSet(state, action: PayloadAction<{ postId: string; poll: FeedPoll }>) {
      const post = state.posts[action.payload.postId];
      if (post) post.poll = action.payload.poll;
    },
    newCountReceived(state, action: PayloadAction<{ tab: FeedTab; value: NewCount }>) {
      state.newCounts[action.payload.tab] = action.payload.value;
    },
    newCountCleared(state, action: PayloadAction<FeedTab>) {
      delete state.newCounts[action.payload];
    },
    scrollChanged(state, action: PayloadAction<{ tab: FeedTab; scrolled: boolean }>) {
      state.scrolled[action.payload.tab] = action.payload.scrolled;
    },
    /** Çıkışta ya da hesap değişince: başka hesabın "beğendim" durumları kalmasın. */
    feedReset() {
      return initialState;
    },
  },
});

/** Optimistic oy: seçeneğe +1, toplamına +1, myVote. */
export function pollWithVote(poll: FeedPoll, option: number): FeedPoll {
  return {
    ...poll,
    myVote: option,
    totalVotes: poll.totalVotes + 1,
    options: poll.options.map((entry, index) => (index === option ? { ...entry, votes: entry.votes + 1 } : entry)),
  };
}

export const {
  listRequested, listReceived, listFailed, postUpserted, postsUpserted, postPrepended, postsRemoved, listKeysRestored,
  reactionApplied, reactionSettled, pollSet, newCountReceived, newCountCleared, scrollChanged, feedReset,
} = feedSlice.actions;
export default feedSlice.reducer;
