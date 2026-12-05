import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { feedReset } from './feedSlice';

/**
 * Gönderi detayındaki yanıt ağacı. Gönderilerin kendisi `feed.posts`'ta
 * (beğeni tek yerde değişir); burada yalnız sıra ve kimlik tutulur.
 * Derinlik en fazla 2: kök → doğrudan yanıt → alt yanıt.
 */
export type ThreadEntry = { postId: string; replyIds: string[]; more: number };
export type ThreadStatus = 'loading' | 'loadingMore' | 'idle' | 'error';

export interface ThreadState {
  /** Kök gönderinin yüklenmesi: 'missing' = silinmiş ya da görünmüyor. */
  post: 'loading' | 'ready' | 'missing' | 'error';
  entries: ThreadEntry[];
  cursor: string | null;
  exhausted: boolean;
  status: ThreadStatus;
}

const emptyThread: ThreadState = { post: 'loading', entries: [], cursor: null, exhausted: false, status: 'loading' };

type Page = { entries: ThreadEntry[]; cursor: string | null };

const feedThreadSlice = createSlice({
  name: 'feedThreads',
  initialState: {} as Record<string, ThreadState>,
  reducers: {
    threadRequested(state, action: PayloadAction<{ rootId: string; more: boolean }>) {
      const thread = (state[action.payload.rootId] ??= { ...emptyThread });
      thread.status = action.payload.more ? 'loadingMore' : 'loading';
    },
    threadPostSet(state, action: PayloadAction<{ rootId: string; post: ThreadState['post'] }>) {
      (state[action.payload.rootId] ??= { ...emptyThread }).post = action.payload.post;
    },
    threadReceived(state, action: PayloadAction<{ rootId: string; more: boolean; page: Page }>) {
      const { rootId, more, page } = action.payload;
      const thread = (state[rootId] ??= { ...emptyThread });
      const seen = new Set(more ? thread.entries.map(entry => entry.postId) : []);
      const fresh = page.entries.filter(entry => !seen.has(entry.postId));
      thread.entries = more ? [...thread.entries, ...fresh] : fresh;
      thread.cursor = page.cursor;
      thread.exhausted = !page.cursor;
      thread.status = 'idle';
    },
    threadFailed(state, action: PayloadAction<{ rootId: string }>) {
      const thread = state[action.payload.rootId];
      if (thread) thread.status = 'error';
    },
    /** "N yanıt daha": alt yanıtlar eklenir, kalan sayı güncellenir. */
    subRepliesReceived(state, action: PayloadAction<{ rootId: string; parentId: string; ids: string[]; more: number }>) {
      const entry = state[action.payload.rootId]?.entries.find(e => e.postId === action.payload.parentId);
      if (!entry) return;
      entry.replyIds = [...entry.replyIds, ...action.payload.ids.filter(id => !entry.replyIds.includes(id))];
      entry.more = action.payload.more;
    },
    /** Kendi yanıtın: kökün altına yeni dal ya da bir dalın sonuna. */
    replyAdded(state, action: PayloadAction<{ rootId: string; parentId: string; postId: string }>) {
      const { rootId, parentId, postId } = action.payload;
      const thread = state[rootId];
      if (!thread) return;
      if (parentId === rootId) {
        if (!thread.entries.some(e => e.postId === postId)) thread.entries.push({ postId, replyIds: [], more: 0 });
        return;
      }
      const entry = thread.entries.find(e => e.postId === parentId || e.replyIds.includes(parentId));
      if (entry && !entry.replyIds.includes(postId)) entry.replyIds.push(postId);
    },
  },
  extraReducers: builder => {
    builder.addCase(feedReset, () => ({}));
  },
});

export const {
  threadRequested, threadPostSet, threadReceived, threadFailed, subRepliesReceived, replyAdded,
} = feedThreadSlice.actions;
export default feedThreadSlice.reducer;
