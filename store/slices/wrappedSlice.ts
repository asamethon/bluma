import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { WrappedCommunityDoc, WrappedUserDoc } from '@/features/wrapped/types';
import type { WrappedWindow } from '@/features/wrapped/utils/visibility';

interface WrappedState {
  /** Verinin ait olduğu kullanıcı; hesap değişince yeniden okunur. */
  uid: string | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  doc: WrappedUserDoc | null;
  community: WrappedCommunityDoc | null;
  window: WrappedWindow | null;
}

const initialState: WrappedState = { uid: null, status: 'idle', doc: null, community: null, window: null };

const wrappedSlice = createSlice({
  name: 'wrapped',
  initialState,
  reducers: {
    wrappedLoading(_state, action: PayloadAction<string>) {
      return { ...initialState, uid: action.payload, status: 'loading' };
    },
    wrappedLoaded(state, action: PayloadAction<Omit<WrappedState, 'status'>>) {
      if (state.uid !== action.payload.uid) return state;
      return { ...action.payload, status: 'ready' };
    },
    /** Misafir yalnız pencereyi okur (özet yok); kullanıcı verisine dokunmaz. */
    wrappedConfigLoaded(state, action: PayloadAction<WrappedWindow>) {
      if (state.uid === null) state.window = action.payload;
    },
    wrappedFailed(state, action: PayloadAction<string>) {
      if (state.uid === action.payload) state.status = 'error';
    },
  },
});

export const { wrappedLoading, wrappedLoaded, wrappedConfigLoaded, wrappedFailed } = wrappedSlice.actions;
export default wrappedSlice.reducer;
