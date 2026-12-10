import type { ChapterExtras, ChapterPoll, NextChapterStatus } from '@/types';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface ReaderExtrasState {
  /** Bölüm kimliği → ekleri (doküman yoksa boş ek). Oturum boyunca tutulur. */
  byChapter: Record<string, ChapterExtras>;
  /**
   * Bölüm anahtarı → anketi (`null`: anket yok ya da okunamadı). Yalnız ekinde
   * `hasPoll` olan bölümde istenir; oy ve "Haber ver" iyimser yazılır.
   */
  polls: Record<string, ChapterPoll | null>;
  /**
   * Hikâye anahtarı → planlı bölümün hatırlatma durumu (`null`: sunucuda plan yok ya
   * da okunamadı; geri sayım yine görünür, hatırlatma görünmez). "Hatırlat" iyimser.
   */
  nextChapters: Record<string, NextChapterStatus | null>;
  /** Sunucu saati − cihaz saati (ms): geri sayım sunucu zamanıyla karşılaştırılır. */
  serverOffsetMs: number;
  /** Native testler › Okuyucu demo verisi (yalnız iç build'ler, kalıcı değil). */
  demo: boolean;
  /** Demo planı 2 gün yerine 2 dakika sonra (süre dolunca kartın dönüşünü denemek için). */
  demoQuickCountdown: boolean;
}

const initialState: ReaderExtrasState = {
  byChapter: {}, polls: {}, nextChapters: {}, serverOffsetMs: 0, demo: false, demoQuickCountdown: false,
};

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
    setNextChapterStatus(state, action: PayloadAction<{ key: string; status: NextChapterStatus | null }>) {
      state.nextChapters[action.payload.key] = action.payload.status;
    },
    setServerOffset(state, action: PayloadAction<number>) {
      state.serverOffsetMs = action.payload;
    },
    setReaderDemo(state, action: PayloadAction<boolean>) {
      state.demo = action.payload;
      // Demo anketi gerçek anahtarla çakışmasın: anahtar değişince önbellek boşalır.
      state.polls = {};
      state.nextChapters = {};
    },
    setDemoQuickCountdown(state, action: PayloadAction<boolean>) {
      state.demoQuickCountdown = action.payload;
      state.nextChapters = {};
    },
  },
});

export const {
  setChapterExtras, setChapterPoll, setNextChapterStatus, setServerOffset, setReaderDemo, setDemoQuickCountdown,
} = readerExtrasSlice.actions;
export default readerExtrasSlice.reducer;
