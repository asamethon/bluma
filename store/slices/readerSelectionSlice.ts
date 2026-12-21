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
  /**
   * Seçimi başka satıra geçen satırın sayacı. Satır yalnız KENDİ sayacına abone
   * olur: seçim sürerken (tutamaç sürüklenirken) satır yeniden çizilmez.
   */
  dropped: Record<string, number>;
  /** Sayfaya şu anki dokunuş sırasında seçim değişti mi (parmak kalkınca sayfa dokunuşu sayılmaz). */
  touchSelected: boolean;
  /** Şu anki dokunuşun başladığı yer ve an. */
  touchStart: TouchPoint | null;
  /**
   * Okuyucunun kaydırma konumu, kaba bantlar hâlinde (bkz. readerViewport):
   * yalnız bu bandın çevresindeki paragraflar native seçilebilir metindir.
   */
  viewportBand: number;
}

/** Dokunuşun sayfa koordinatı ve zaman damgası (ms). */
export type TouchPoint = { x: number; y: number; t: number };

/** Bundan uzun ya da bundan fazla kayan dokunuş "dokunma" değildir (uzun basış, tutamaç sürükleme). */
const TAP_MAX_MS = 500;
const TAP_SLOP = 10;

const initialState: ReaderSelectionState = { active: null, menuHidden: false, clearToken: 0, dropped: {}, touchSelected: false, touchStart: null, viewportBand: 0 };

const readerSelectionSlice = createSlice({
  name: 'readerSelection',
  initialState,
  reducers: {
    selectionChanged(state, action: PayloadAction<ReaderSelection>) {
      const previous = state.active?.key;
      if (previous && previous !== action.payload.key) state.dropped[previous] = (state.dropped[previous] ?? 0) + 1;
      state.active = action.payload;
      state.menuHidden = false;
      state.touchSelected = true;
    },
    /** Bir satırın seçimi kalktı: yalnız etkin seçim o satırınsa düşer. */
    selectionCleared(state, action: PayloadAction<string>) {
      if (state.active?.key === action.payload) state.active = null;
      state.touchSelected = true;
    },
    /** Sayfaya yeni dokunuş başladı (dokunuş başı). */
    pageTouchStarted(state, action: PayloadAction<TouchPoint>) {
      state.touchSelected = false;
      state.touchStart = action.payload;
    },
    hideSelectionMenu(state) {
      if (state.active) state.menuHidden = true;
    },
    viewportBandChanged(state, action: PayloadAction<number>) {
      state.viewportBand = action.payload;
    },
    clearReaderSelection(state) {
      state.active = null;
      state.clearToken += 1;
    },
  },
});

export const {
  selectionChanged, selectionCleared, pageTouchStarted, hideSelectionMenu, clearReaderSelection, viewportBandChanged,
} = readerSelectionSlice.actions;

/**
 * Parmak sayfadan kalktığında ne olur. Uzun basış ve tutamaç sürükleme de sayfanın
 * Pressable'ına "basış" olarak düşer (yoksa seçim parmak kalkar kalkmaz temizleniyordu).
 * Yalnız kısa ve kımıldamayan dokunuş sayılır: iOS tutamaç sürüklemesinin seçim
 * olayını parmak kalktıktan SONRA gönderdiği için seçim bayrağı tek başına yetmez.
 */
export function pageTapEffect(
  state: Pick<ReaderSelectionState, 'active' | 'touchSelected' | 'touchStart'>,
  release: TouchPoint,
): 'ignore' | 'clear' | 'chrome' {
  const start = state.touchStart;
  const tap = start != null && release.t - start.t < TAP_MAX_MS
    && Math.hypot(release.x - start.x, release.y - start.y) < TAP_SLOP;
  if (!tap || state.touchSelected) return 'ignore';
  return state.active ? 'clear' : 'chrome';
}
export default readerSelectionSlice.reducer;
