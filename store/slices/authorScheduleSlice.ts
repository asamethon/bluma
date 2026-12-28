import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Yazarın planlı bölümü, metinsiz künyesi (Stüdyo satırı, planlı bölüm menüsü). */
export type ScheduledSummary = {
  chapterId: string;
  title: string;
  wordCount: number;
  publishAt: number;
  premiere: boolean;
};

type State = {
  /** Hikâye kimliği → planlı bölüm; `null` = plan yok; anahtar yoksa henüz okunmadı. */
  byStory: Record<string, ScheduledSummary | null>;
  /** Native testler › "Yazar demo verisi": açıldığı an (sahte planın zamanı buna göre). */
  demoSince: number | null;
  /** Hikâye kimliği → bildirimleri kapalı mı (`users/{uid}/storyMutes`). */
  muted: Record<string, boolean>;
  /** Hikâye kimliği → yeni bölümden haber almaya abone mi (`stories/{id}/subscribers/{uid}`); anahtar yoksa okunmadı. */
  subscribed: Record<string, boolean>;
  /** Stüdyo › planlı bölüm menüsü açık olan hikâye (satırdaki "…" ya da `schedule_failed` bildirimi). */
  menuStoryId: string | null;
};

const initialState: State = { byStory: {}, demoSince: null, muted: {}, subscribed: {}, menuStoryId: null };

const slice = createSlice({
  name: 'authorSchedule',
  initialState,
  reducers: {
    setScheduledChapter(state, action: PayloadAction<{ storyId: string; chapter: ScheduledSummary | null }>) {
      state.byStory[action.payload.storyId] = action.payload.chapter;
    },
    setAuthorDemo(state, action: PayloadAction<number | null>) {
      state.demoSince = action.payload;
    },
    setStoryMuted(state, action: PayloadAction<{ storyId: string; muted: boolean }>) {
      state.muted[action.payload.storyId] = action.payload.muted;
    },
    setStorySubscribed(state, action: PayloadAction<{ storyId: string; subscribed: boolean }>) {
      state.subscribed[action.payload.storyId] = action.payload.subscribed;
    },
    setScheduleMenu(state, action: PayloadAction<string | null>) {
      state.menuStoryId = action.payload;
    },
    resetAuthorSchedule: () => initialState,
  },
});

export const {
  setScheduledChapter, setAuthorDemo, setStoryMuted, setStorySubscribed, setScheduleMenu, resetAuthorSchedule,
} = slice.actions;
export default slice.reducer;
