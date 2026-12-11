import type { Post } from '@/features/feed/types';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Soundtrack satırı: yayındaki bölümün şarkısı (`GET /v1/stories/:id/soundtrack`). */
/** Teoriler bölümü: gösterilecek teori ve hikâyenin toplam teori sayısı. */
export type TopTheory = { post: Post; total: number };

export type SoundtrackItem = { chapterId: string; number: number; title: string; artist: string; artworkUrl: string | null };

/**
 * Hikâye sayfasının yeni bölümleri (PR 4.6): Soundtrack ve en çok beğenilen
 * teori. Hikâye başına bir kez okunur, oturum boyunca tutulur. Anahtar yoksa
 * henüz okunmadı; boş liste / null = gösterilecek bir şey yok.
 */
interface StoryPageState {
  soundtrack: Record<string, SoundtrackItem[]>;
  /** Seçim okurun vardığı bölüme göre yapılır; okur ilerleyince yeniden seçilir. */
  topTheory: Record<string, { reached: number; theory: TopTheory | null }>;
}

const initialState: StoryPageState = { soundtrack: {}, topTheory: {} };

const storyPageSlice = createSlice({
  name: 'storyPage',
  initialState,
  reducers: {
    setSoundtrack(state, action: PayloadAction<{ storyId: string; items: SoundtrackItem[] }>) {
      state.soundtrack[action.payload.storyId] = action.payload.items;
    },
    setTopTheory(state, action: PayloadAction<{ storyId: string; reached: number; theory: TopTheory | null }>) {
      const { storyId, reached, theory } = action.payload;
      state.topTheory[storyId] = { reached, theory };
    },
  },
});

export const { setSoundtrack, setTopTheory } = storyPageSlice.actions;
export default storyPageSlice.reducer;
