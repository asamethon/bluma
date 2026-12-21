import type { Engager, EngagerKind } from '@/features/feed/types';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { feedReset } from './feedSlice';

/**
 * Beğenenler / yeniden paylaşanlar (yalnız gönderinin yazarına). Anahtar `postId:kind`;
 * alt sayfa açıkken okunur, her açılışta ilk sayfa yeniden çekilir.
 */
export type EngagerStatus = 'loading' | 'loadingMore' | 'ready' | 'error';

export interface EngagerList {
  items: Engager[];
  cursor: string | null;
  total: number | null;
  status: EngagerStatus;
}

export const engagerKey = (postId: string, kind: EngagerKind) => `${postId}:${kind}`;

const engagersSlice = createSlice({
  name: 'engagers',
  initialState: {} as Record<string, EngagerList>,
  reducers: {
    engagersRequested(state, action: PayloadAction<{ key: string; more: boolean }>) {
      const { key, more } = action.payload;
      const current = state[key];
      state[key] = more && current
        ? { ...current, status: 'loadingMore' }
        : { items: current?.items ?? [], cursor: null, total: current?.total ?? null, status: 'loading' };
    },
    engagersReceived(state, action: PayloadAction<{ key: string; more: boolean; items: Engager[]; cursor: string | null; total: number }>) {
      const { key, more, items, cursor, total } = action.payload;
      const previous = more ? state[key]?.items ?? [] : [];
      const seen = new Set(previous.map(item => item.user.id));
      state[key] = { items: [...previous, ...items.filter(item => !seen.has(item.user.id))], cursor, total, status: 'ready' };
    },
    engagersFailed(state, action: PayloadAction<{ key: string; more: boolean }>) {
      const current = state[action.payload.key];
      if (current) current.status = action.payload.more ? 'ready' : 'error';
    },
  },
  extraReducers: builder => {
    builder.addCase(feedReset, () => ({}));
  },
});

export const { engagersRequested, engagersReceived, engagersFailed } = engagersSlice.actions;
export default engagersSlice.reducer;
