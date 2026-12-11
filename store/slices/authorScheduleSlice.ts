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
};

const initialState: State = { byStory: {}, demoSince: null, muted: {} };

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
    resetAuthorSchedule: () => initialState,
  },
});

export const { setScheduledChapter, setAuthorDemo, setStoryMuted, resetAuthorSchedule } = slice.actions;
export default slice.reducer;
