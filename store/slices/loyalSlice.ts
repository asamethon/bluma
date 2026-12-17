import type { LoyalList, ReaderBadge } from '@/features/loyal/types';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { feedReset } from './feedSlice';

/**
 * Sadık Okur (v4 Faz 4, PR 4.11). `lists`: hikâye başına liste + izleyicinin
 * sırası; `fetchedAt` ile 1 saat geçerli (liste gecelik değişir). Rozetler
 * (yorum, paragraf, Akış) aynı listeden okunur: hikâye başına tek istek.
 * `badges`: profil rozetleri (kullanıcı başına).
 */
export type LoyalStatus = 'loading' | 'ready' | 'error';

interface ListEntry {
  status: LoyalStatus;
  fetchedAt: number;
  list: LoyalList | null;
}

interface LoyalState {
  lists: Record<string, ListEntry>;
  badges: Record<string, { status: LoyalStatus; fetchedAt: number; items: ReaderBadge[] }>;
}

const initialState: LoyalState = { lists: {}, badges: {} };

const loyalSlice = createSlice({
  name: 'loyal',
  initialState,
  reducers: {
    listRequested(state, action: PayloadAction<string>) {
      const entry = state.lists[action.payload];
      // Eski liste yenilenirken görünür kalır (satır yanıp sönmez).
      if (entry) entry.status = entry.list ? entry.status : 'loading';
      else state.lists[action.payload] = { status: 'loading', fetchedAt: 0, list: null };
    },
    listReceived(state, action: PayloadAction<{ storyId: string; list: LoyalList; at: number }>) {
      const { storyId, list, at } = action.payload;
      state.lists[storyId] = { status: 'ready', fetchedAt: at, list };
    },
    /** Hata (bayrak kapalı, servis yok): bölüm çizilmez, rozet görünmez; bir saat sonra yeniden denenir. */
    listFailed(state, action: PayloadAction<{ storyId: string; at: number }>) {
      const entry = state.lists[action.payload.storyId];
      state.lists[action.payload.storyId] = { status: entry?.list ? 'ready' : 'error', fetchedAt: action.payload.at, list: entry?.list ?? null };
    },
    badgesRequested(state, action: PayloadAction<string>) {
      if (!state.badges[action.payload]) state.badges[action.payload] = { status: 'loading', fetchedAt: 0, items: [] };
    },
    badgesReceived(state, action: PayloadAction<{ userId: string; items: ReaderBadge[]; at: number }>) {
      const { userId, items, at } = action.payload;
      state.badges[userId] = { status: 'ready', fetchedAt: at, items };
    },
    badgesFailed(state, action: PayloadAction<{ userId: string; at: number }>) {
      const entry = state.badges[action.payload.userId];
      state.badges[action.payload.userId] = { status: 'error', fetchedAt: action.payload.at, items: entry?.items ?? [] };
    },
    /** Gizlilik anahtarı ya da demo değişti: her şey yeniden okunur. */
    loyalCleared() {
      return initialState;
    },
  },
  extraReducers: builder => {
    builder.addCase(feedReset, () => initialState);
  },
});

export const {
  listRequested, listReceived, listFailed, badgesRequested, badgesReceived, badgesFailed, loyalCleared,
} = loyalSlice.actions;
export default loyalSlice.reducer;
