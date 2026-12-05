import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { feedReset } from './feedSlice';

/**
 * Spoiler kalkanı: hikâye başına okurun vardığı bölüm (cihazdaki okuma
 * ilerlemesinden; Postgres'e gitmez) ve bu oturumda "Yine de göster" denen
 * gönderiler. Oturum değişince (feedReset) sıfırlanır.
 */
interface SpoilerState {
  reached: Record<string, number>;
  pending: Record<string, true>;
  revealed: Record<string, true>;
}

const initialState: SpoilerState = { reached: {}, pending: {}, revealed: {} };

const spoilerSlice = createSlice({
  name: 'spoiler',
  initialState,
  reducers: {
    progressRequested(state, action: PayloadAction<string>) {
      state.pending[action.payload] = true;
    },
    /** Okur geri dönse de bir kez vardığı bölüm açık kalır (en büyük değer). */
    progressKnown(state, action: PayloadAction<{ storyId: string; reached: number }>) {
      const { storyId, reached } = action.payload;
      delete state.pending[storyId];
      state.reached[storyId] = Math.max(state.reached[storyId] ?? 0, reached);
    },
    progressFailed(state, action: PayloadAction<string>) {
      delete state.pending[action.payload];
    },
    postRevealed(state, action: PayloadAction<string>) {
      state.revealed[action.payload] = true;
    },
    postVeiled(state, action: PayloadAction<string>) {
      delete state.revealed[action.payload];
    },
  },
  extraReducers: builder => {
    builder.addCase(feedReset, () => initialState);
  },
});

export const { progressRequested, progressKnown, progressFailed, postRevealed, postVeiled } = spoilerSlice.actions;
export default spoilerSlice.reducer;
