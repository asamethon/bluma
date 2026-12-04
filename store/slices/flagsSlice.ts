import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { FLAG_DEFAULTS, type Flags } from '@/features/flags/flags';

interface FlagsState {
  values: Flags;
  /** default: hiç bilgi yok; cache: son bilinen değer; remote: bu oturumda sunucudan. */
  source: 'default' | 'cache' | 'remote';
}

const initialState: FlagsState = { values: { ...FLAG_DEFAULTS }, source: 'default' };

const flagsSlice = createSlice({
  name: 'flags',
  initialState,
  reducers: {
    setFlags(state, action: PayloadAction<{ values: Flags; source: FlagsState['source'] }>) {
      state.values = action.payload.values;
      state.source = action.payload.source;
    },
  },
});

export const { setFlags } = flagsSlice.actions;
export default flagsSlice.reducer;
