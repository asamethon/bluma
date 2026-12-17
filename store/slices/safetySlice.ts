import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { FeedUser, MuteList, ReportQueueItem } from '@/features/feed/types';
import { feedReset } from './feedSlice';
import { queueKey } from '@/features/safety/utils/queueTarget';

/** Tek global sayfa: menü, şikâyet, engel onayı, yanıt izni. Üst üste modal açılmaz, içerik değişir. */
export type SafetySheet =
  | { kind: 'menu'; postId: string }
  | { kind: 'report'; postId: string }
  | { kind: 'block'; user: FeedUser }
  | { kind: 'replyPolicy'; postId: string };

/** Toast'taki "Geri al"ın ne yapacağı (fonksiyon store'a konmaz). */
export type SafetyUndo = { type: 'unmuteUser'; user: FeedUser } | { type: 'unmuteTag'; tag: string };

export interface SafetyToast {
  id: number;
  message: string;
  undo?: SafetyUndo;
}

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface SafetyState {
  /** Son açılan sayfa; kapanma animasyonu bitene dek içerik görünsün diye kapatınca silinmez. */
  sheet: SafetySheet | null;
  sheetOpen: boolean;
  toast: SafetyToast | null;
  mutes: MuteList & { status: Status };
  blocked: { users: FeedUser[]; status: Status };
  /** Moderasyon kuyruğu (yalnız admin). */
  queue: { items: ReportQueueItem[]; cursor: string | null; status: Status };
}

const initialState: SafetyState = {
  sheet: null,
  sheetOpen: false,
  toast: null,
  mutes: { users: [], tags: [], status: 'idle' },
  blocked: { users: [], status: 'idle' },
  queue: { items: [], cursor: null, status: 'idle' },
};

let toastSeq = 0;

const safetySlice = createSlice({
  name: 'safety',
  initialState,
  reducers: {
    sheetOpened(state, action: PayloadAction<SafetySheet>) {
      state.sheet = action.payload;
      state.sheetOpen = true;
    },
    sheetClosed(state) {
      state.sheetOpen = false;
    },
    toastShown: {
      reducer(state, action: PayloadAction<SafetyToast>) {
        state.toast = action.payload;
      },
      prepare: (message: string, undo?: SafetyUndo) => ({ payload: { id: ++toastSeq, message, undo } }),
    },
    toastHidden(state, action: PayloadAction<number>) {
      if (state.toast?.id === action.payload) state.toast = null;
    },
    mutesRequested(state) {
      state.mutes.status = 'loading';
    },
    mutesReceived(state, action: PayloadAction<MuteList>) {
      state.mutes = { ...action.payload, status: 'ready' };
    },
    mutesFailed(state) {
      state.mutes.status = 'error';
    },
    /** Sessizden çıkarma/geri alma: listeden anında düşer ya da geri gelir. */
    muteUserSet(state, action: PayloadAction<{ user: FeedUser; on: boolean }>) {
      const { user, on } = action.payload;
      state.mutes.users = state.mutes.users.filter(m => m.user.id !== user.id);
      if (on) state.mutes.users.unshift({ user, mutedAt: new Date().toISOString() });
    },
    muteTagSet(state, action: PayloadAction<{ tag: string; on: boolean }>) {
      const { tag, on } = action.payload;
      state.mutes.tags = state.mutes.tags.filter(m => m.tag !== tag);
      if (on) state.mutes.tags.unshift({ tag, mutedAt: new Date().toISOString() });
    },
    blockedRequested(state) {
      state.blocked.status = 'loading';
    },
    blockedReceived(state, action: PayloadAction<FeedUser[]>) {
      state.blocked = { users: action.payload, status: 'ready' };
    },
    blockedFailed(state) {
      state.blocked.status = 'error';
    },
    blockedUserRemoved(state, action: PayloadAction<string>) {
      state.blocked.users = state.blocked.users.filter(u => u.id !== action.payload);
    },
    queueRequested(state) {
      state.queue.status = 'loading';
    },
    queueReceived(state, action: PayloadAction<{ items: ReportQueueItem[]; nextCursor: string | null; append: boolean }>) {
      const { items, nextCursor, append } = action.payload;
      state.queue = { items: append ? [...state.queue.items, ...items] : items, cursor: nextCursor, status: 'ready' };
    },
    queueFailed(state) {
      state.queue.status = 'error';
    },
    /** `kind:id` (features/safety/utils/queueTarget.ts queueKey). */
    queueItemRemoved(state, action: PayloadAction<string>) {
      state.queue.items = state.queue.items.filter((item, index) => queueKey(item, String(index)) !== action.payload);
    },
    queueRestored(state, action: PayloadAction<ReportQueueItem[]>) {
      state.queue.items = action.payload;
    },
  },
  extraReducers: builder => {
    builder.addCase(feedReset, () => initialState);
  },
});

export const {
  sheetOpened, sheetClosed, toastShown, toastHidden, mutesRequested, mutesReceived, mutesFailed,
  muteUserSet, muteTagSet, blockedRequested, blockedReceived, blockedFailed, blockedUserRemoved,
  queueRequested, queueReceived, queueFailed, queueItemRemoved, queueRestored,
} = safetySlice.actions;
export default safetySlice.reducer;
