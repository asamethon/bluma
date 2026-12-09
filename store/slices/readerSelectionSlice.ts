import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Okuyucuda seçili metin (v4 3.11): seçim menüsü ve aksiyonları bunu okur. */
export type ReaderSelection = {
  /** Satırın kimliği: `hikâye:bölüm:paragraf:satır`. Bayat seçimi ayırt eder. */
  key: string;
  storyId: string;
  chapterIndex: number;
  /** Seçilen metin (gösterilen biçimiyle, `_` işaretleri yok). */
  text: string;
  /** Satırın çapası; boş satırda (yorum bağlanamaz) null. */
  anchor: string | null;
  /** Satırın bölümdeki düz sırası ve görsel paragraf numarası (1'den). */
  order: number;
  paragraph: number;
  /** Satırdaki paragraf yorumu sayısı. */
  count: number;
  /** Seçimin pencere dikdörtgeni (menünün yeri). */
  rect: { x: number; y: number; width: number; height: number } | null;
};

interface ReaderSelectionState {
  active: ReaderSelection | null;
  /** Kaydırma başlayınca menü gizlenir, seçim durur; yeni seçim menüyü geri getirir. */
  menuHidden: boolean;
  /** Her artışta bütün satırlardaki etkin seçim temizlenir (aksiyondan sonra). */
  clearToken: number;
}

const initialState: ReaderSelectionState = { active: null, menuHidden: false, clearToken: 0 };

const readerSelectionSlice = createSlice({
  name: 'readerSelection',
  initialState,
  reducers: {
    selectionChanged(state, action: PayloadAction<ReaderSelection>) {
      state.active = action.payload;
      state.menuHidden = false;
    },
    /** Bir satırın seçimi kalktı: yalnız etkin seçim o satırınsa düşer. */
    selectionCleared(state, action: PayloadAction<string>) {
      if (state.active?.key === action.payload) state.active = null;
    },
    hideSelectionMenu(state) {
      if (state.active) state.menuHidden = true;
    },
    clearReaderSelection(state) {
      state.active = null;
      state.clearToken += 1;
    },
  },
});

export const { selectionChanged, selectionCleared, hideSelectionMenu, clearReaderSelection } = readerSelectionSlice.actions;
export default readerSelectionSlice.reducer;
