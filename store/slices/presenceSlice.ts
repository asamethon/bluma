import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface PresenceState {
  /**
   * Hikâye → "şu an okuyor" sayısı. Yalnız eşiği geçenler durur; sorulup
   * yanıtta olmayan hikâye silinir (rozet kaybolur).
   */
  counts: Record<string, number>;
}

const initialState: PresenceState = { counts: {} };

const presenceSlice = createSlice({
  name: 'presence',
  initialState,
  reducers: {
    liveReadersReceived(state, action: PayloadAction<{ ids: string[]; counts: Record<string, number> }>) {
      for (const id of action.payload.ids) {
        const count = action.payload.counts[id];
        if (count) state.counts[id] = count;
        else delete state.counts[id];
      }
    },
  },
});

export const { liveReadersReceived } = presenceSlice.actions;
export default presenceSlice.reducer;
