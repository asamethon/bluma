import type { ReaderMood } from '@/types';
import type { SongPath } from './preferencesSlice';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Ambiyans kanalının hâli: dosya hazırlanıyor ya da döngüde çalıyor. */
export type AmbienceChannel = 'loading' | 'playing';

interface ReaderAudioState {
  /** Açık ambiyans sesleri (kapalı olan anahtarda yok). */
  ambience: Partial<Record<ReaderMood, AmbienceChannel>>;
  /** Ses başına seviye (0–1); kapatıp açınca hatırlanır, oturum boyunca. */
  volumes: Record<ReaderMood, number>;
  /** "Bu bölümün ruh hali" önerisinin × ile kapatıldığı bölümler (cihazda kalıcı). */
  dismissedMoods: string[];
  dismissedLoaded: boolean;
  /**
   * Bluma içinde çalınması istenen bölüm şarkısı (Apple Music / YouTube).
   * Oynatıcılar PR 3.7 (MusicBar) ve 3.8 (YouTube alanı) ile gelir; o zamana
   * kadar kart "hazırlanıyor" satırı gösterir.
   */
  songRequest: { trackId: number; path: Exclude<SongPath, 'spotify'> } | null;
}

export const DEFAULT_AMBIENCE_VOLUME = 0.6;

const initialState: ReaderAudioState = {
  ambience: {},
  volumes: {
    rain: DEFAULT_AMBIENCE_VOLUME,
    fireplace: DEFAULT_AMBIENCE_VOLUME,
    cafe: DEFAULT_AMBIENCE_VOLUME,
    night: DEFAULT_AMBIENCE_VOLUME,
    sea: DEFAULT_AMBIENCE_VOLUME,
  },
  dismissedMoods: [],
  dismissedLoaded: false,
  songRequest: null,
};

const readerAudioSlice = createSlice({
  name: 'readerAudio',
  initialState,
  reducers: {
    setAmbienceChannel(state, action: PayloadAction<{ sound: ReaderMood; channel: AmbienceChannel | null }>) {
      const { sound, channel } = action.payload;
      if (channel) state.ambience[sound] = channel;
      else delete state.ambience[sound];
    },
    setAmbienceVolume(state, action: PayloadAction<{ sound: ReaderMood; volume: number }>) {
      state.volumes[action.payload.sound] = Math.min(1, Math.max(0, action.payload.volume));
    },
    clearAmbience(state) {
      state.ambience = {};
    },
    setSongRequest(state, action: PayloadAction<ReaderAudioState['songRequest']>) {
      state.songRequest = action.payload;
    },
    setDismissedMoods(state, action: PayloadAction<string[]>) {
      state.dismissedMoods = action.payload;
      state.dismissedLoaded = true;
    },
  },
});

export const {
  setAmbienceChannel, setAmbienceVolume, clearAmbience, setDismissedMoods, setSongRequest,
} = readerAudioSlice.actions;
export default readerAudioSlice.reducer;
