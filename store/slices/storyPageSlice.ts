import type { Post } from '@/features/feed/types';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Teoriler bölümü: gösterilecek teori ve hikâyenin toplam teori sayısı. */
export type TopTheory = { post: Post; total: number };

/** Soundtrack satırı: yayındaki bölümün şarkısı (`GET /v1/stories/:id/soundtrack`). */
export type SoundtrackItem = { chapterId: string; number: number; title: string; artist: string; artworkUrl: string | null };

/**
 * Hikâye sayfasının yeni bölümleri (PR 4.6): Soundtrack ve en çok beğenilen
 * teori. Anahtar yoksa henüz okunmadı; boş liste / null = gösterilecek bir şey yok.
 */
interface StoryPageState {
  /** `version`: okunduğu andaki yayın listesi (bölüm kimlikleri); liste değişince yeniden okunur. */
  soundtrack: Record<string, { version: string; items: SoundtrackItem[] }>;
  /** Seçim okurun vardığı bölüme göre yapılır; okur ilerleyince yeniden seçilir. */
  topTheory: Record<string, { reached: number; theory: TopTheory | null }>;
}

const initialState: StoryPageState = { soundtrack: {}, topTheory: {} };

const storyPageSlice = createSlice({
  name: 'storyPage',
  initialState,
  reducers: {
    setSoundtrack(state, action: PayloadAction<{ storyId: string; version: string; items: SoundtrackItem[] }>) {
      const { storyId, version, items } = action.payload;
      state.soundtrack[storyId] = { version, items };
    },
    /** Bölüm yayından kalkınca: Soundtrack ve teori yeniden okunur. */
    clearStorySections(state, action: PayloadAction<string>) {
      delete state.soundtrack[action.payload];
      delete state.topTheory[action.payload];
    },
    setTopTheory(state, action: PayloadAction<{ storyId: string; reached: number; theory: TopTheory | null }>) {
      const { storyId, reached, theory } = action.payload;
      state.topTheory[storyId] = { reached, theory };
    },
  },
});

export const { clearStorySections, setSoundtrack, setTopTheory } = storyPageSlice.actions;
export default storyPageSlice.reducer;
