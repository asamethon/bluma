import type { ChapterExtras } from '@/types';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface ReaderExtrasState {
  /** Bölüm kimliği → ekleri (doküman yoksa boş ek). Oturum boyunca tutulur. */
  byChapter: Record<string, ChapterExtras>;
  /** Native testler › Okuyucu demo verisi (yalnız iç build'ler, kalıcı değil). */
  demo: boolean;
}

const initialState: ReaderExtrasState = { byChapter: {}, demo: false };

const readerExtrasSlice = createSlice({
  name: 'readerExtras',
  initialState,
  reducers: {
    setChapterExtras(state, action: PayloadAction<{ chapterId: string; extras: ChapterExtras }>) {
      state.byChapter[action.payload.chapterId] = action.payload.extras;
    },
    setReaderDemo(state, action: PayloadAction<boolean>) {
      state.demo = action.payload;
    },
  },
});

export const { setChapterExtras, setReaderDemo } = readerExtrasSlice.actions;
export default readerExtrasSlice.reducer;
