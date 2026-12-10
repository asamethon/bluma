import type { ChapterExtras, ChapterPoll } from '@/types';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface ReaderExtrasState {
  /** Bölüm kimliği → ekleri (doküman yoksa boş ek). Oturum boyunca tutulur. */
  byChapter: Record<string, ChapterExtras>;
  /**
   * Bölüm anahtarı → anketi (`null`: anket yok ya da okunamadı). Yalnız ekinde
   * `hasPoll` olan bölümde istenir; oy ve "Haber ver" iyimser yazılır.
   */
  polls: Record<string, ChapterPoll | null>;
  /** Native testler › Okuyucu demo verisi (yalnız iç build'ler, kalıcı değil). */
  demo: boolean;
}

const initialState: ReaderExtrasState = { byChapter: {}, polls: {}, demo: false };

const readerExtrasSlice = createSlice({
  name: 'readerExtras',
  initialState,
  reducers: {
    setChapterExtras(state, action: PayloadAction<{ chapterId: string; extras: ChapterExtras }>) {
      state.byChapter[action.payload.chapterId] = action.payload.extras;
    },
    setChapterPoll(state, action: PayloadAction<{ key: string; poll: ChapterPoll | null }>) {
      state.polls[action.payload.key] = action.payload.poll;
    },
    setReaderDemo(state, action: PayloadAction<boolean>) {
      state.demo = action.payload;
      // Demo anketi gerçek anahtarla çakışmasın: anahtar değişince önbellek boşalır.
      state.polls = {};
    },
  },
});

export const { setChapterExtras, setChapterPoll, setReaderDemo } = readerExtrasSlice.actions;
export default readerExtrasSlice.reducer;
