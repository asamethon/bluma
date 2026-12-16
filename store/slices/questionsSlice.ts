import type { InboxPage, Question, QuestionBox, QuestionSettings, QuestionStatus, SettingsPatch } from '@/features/questions/types';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { feedReset } from './feedSlice';

/**
 * Yazara Sor (v4 Faz 4, PR 4.10). `boxes`: başkasının profilindeki kutu
 * (kapalıysa giriş hiç görünmez). `inbox`: yazarın gelen kutusu, iki sekme.
 */
export type LoadStatus = 'idle' | 'loading' | 'loadingMore' | 'ready' | 'error';

interface InboxList {
  ids: string[];
  cursor: string | null;
  status: LoadStatus;
}

interface QuestionsState {
  boxes: Record<string, { status: 'loading' | 'ready' | 'error'; box: QuestionBox | null }>;
  items: Record<string, Question>;
  inbox: Record<QuestionStatus, InboxList>;
  /** Yanıt bekleyen sayısı (Stüdyo ve profil menüsü girişi); bilinmiyorsa null. */
  pendingCount: number | null;
  settings: QuestionSettings | null;
}

const emptyList: InboxList = { ids: [], cursor: null, status: 'idle' };
const initialState: QuestionsState = {
  boxes: {}, items: {}, inbox: { pending: emptyList, answered: emptyList }, pendingCount: null, settings: null,
};

const questionsSlice = createSlice({
  name: 'questions',
  initialState,
  reducers: {
    boxRequested(state, action: PayloadAction<string>) {
      const entry = state.boxes[action.payload];
      if (!entry) state.boxes[action.payload] = { status: 'loading', box: null };
    },
    boxReceived(state, action: PayloadAction<{ userId: string; box: QuestionBox }>) {
      state.boxes[action.payload.userId] = { status: 'ready', box: action.payload.box };
    },
    /** Hata kutuyu gizler (kapalı kutu gibi): giriş belirsiz durumda görünmez. */
    boxFailed(state, action: PayloadAction<string>) {
      state.boxes[action.payload] = { status: 'error', box: null };
    },
    inboxRequested(state, action: PayloadAction<{ status: QuestionStatus; more: boolean }>) {
      state.inbox[action.payload.status].status = action.payload.more ? 'loadingMore' : 'loading';
    },
    inboxReceived(state, action: PayloadAction<{ status: QuestionStatus; page: InboxPage; more: boolean }>) {
      const { status, page, more } = action.payload;
      for (const item of page.items) state.items[item.id] = item;
      const ids = page.items.map(item => item.id);
      const list = state.inbox[status];
      list.ids = more ? [...list.ids, ...ids.filter(id => !list.ids.includes(id))] : ids;
      list.cursor = page.nextCursor;
      list.status = 'ready';
      if (typeof page.pendingCount === 'number') state.pendingCount = page.pendingCount;
    },
    inboxFailed(state, action: PayloadAction<QuestionStatus>) {
      state.inbox[action.payload].status = 'error';
    },
    pendingCountReceived(state, action: PayloadAction<number>) {
      state.pendingCount = action.payload;
    },
    /** Sil (iyimser) ya da yanıtlandı: yanıt bekleyenlerden çıkar. */
    questionLeftPending(state, action: PayloadAction<string>) {
      const list = state.inbox.pending;
      if (!list.ids.includes(action.payload)) return;
      list.ids = list.ids.filter(id => id !== action.payload);
      if (state.pendingCount) state.pendingCount -= 1;
    },
    /** Silme geri alındı: eski yerine döner. */
    questionRestored(state, action: PayloadAction<{ id: string; index: number }>) {
      const list = state.inbox.pending;
      if (list.ids.includes(action.payload.id)) return;
      list.ids.splice(Math.min(action.payload.index, list.ids.length), 0, action.payload.id);
      if (state.pendingCount != null) state.pendingCount += 1;
    },
    questionAnswered(state, action: PayloadAction<{ id: string; postId: string; at: string }>) {
      const item = state.items[action.payload.id];
      if (!item) return;
      item.status = 'answered';
      item.answerPostId = action.payload.postId;
      item.answeredAt = action.payload.at;
      const answered = state.inbox.answered;
      if (answered.status !== 'idle') answered.ids = [item.id, ...answered.ids.filter(id => id !== item.id)];
    },
    settingsReceived(state, action: PayloadAction<QuestionSettings>) {
      state.settings = action.payload;
    },
    settingsPatched(state, action: PayloadAction<SettingsPatch>) {
      if (state.settings) state.settings = { ...state.settings, ...action.payload, isDefault: false };
    },
  },
  extraReducers: builder => {
    builder.addCase(feedReset, () => initialState);
  },
});

export const {
  boxRequested, boxReceived, boxFailed, inboxRequested, inboxReceived, inboxFailed, pendingCountReceived,
  questionLeftPending, questionRestored, questionAnswered, settingsReceived, settingsPatched,
} = questionsSlice.actions;
export default questionsSlice.reducer;
