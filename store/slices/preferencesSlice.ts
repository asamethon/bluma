import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type ReadingTheme = 'light' | 'sepia' | 'dark' | 'black';
export type ReadingFont = 'serif' | 'sans';
export type ReadingLineSpacing = 'compact' | 'normal' | 'relaxed';
/** Bölüm şarkısının çalma yolu (v4 Faz 3); `null` = henüz seçilmedi, ilk ▶'de sorulur. */
/** `appleMusic`: Bluma'da MusicKit ile çalar; `appleMusicLink`: Apple Music'te açılır (dış bağlantı). */
export type SongPath = 'appleMusic' | 'appleMusicLink' | 'youtube' | 'spotify';

interface PreferencesState {
  showMatureContent: boolean;
  loaded: boolean;
  readingTheme: ReadingTheme;
  readingFont: ReadingFont;
  readingLineSpacing: ReadingLineSpacing;
  /** Okuma gövdesinin punto ölçüsü — okuyucu ayarlarından değiştirilir. */
  readingFontSize: number;
  /** Okuma Ayarları › Okurken (v4 Faz 3). */
  paragraphComments: boolean;
  moodSuggestion: boolean;
  songPath: SongPath | null;
}

const initialState: PreferencesState = {
  showMatureContent: false,
  loaded: false,
  readingTheme: 'light',
  readingFont: 'serif',
  readingLineSpacing: 'normal',
  readingFontSize: 19,
  paragraphComments: true,
  moodSuggestion: true,
  songPath: null,
};

const preferencesSlice = createSlice({
  name: 'preferences',
  initialState,
  reducers: {
    patchPreferences(state, action: PayloadAction<Partial<PreferencesState>>) {
      Object.assign(state, action.payload);
    },
  },
});

export const { patchPreferences } = preferencesSlice.actions;
export default preferencesSlice.reducer;
