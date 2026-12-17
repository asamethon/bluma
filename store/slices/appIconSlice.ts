import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { IconCollections, IconSeason } from '@/features/appIcon/utils/season';

/** unseen → kart gösterilebilir; showing → bu oturumda gösterildi (kayıt yazıldı); done → gizli. */
export type PromptState = 'unseen' | 'showing' | 'done';
/** Sezon sonu şeridi (yalnız iOS) ya da Android'de "çıkınca değişecek" notu. */
export type AppIconNotice = 'season-end' | null;

interface AppIconState {
  /** Native durum okundu mu; okunmadan hiçbir ikon arayüzü çizilmez. */
  ready: boolean;
  supported: boolean;
  /** Kullanıcının gördüğü seçim ("default" ya da ikon kimliği). Android'de bekleyen seçim dahil. */
  current: string;
  /** Android: seçim kaydedildi, uygulama arka plana geçince uygulanacak. */
  pending: boolean;
  season: IconSeason | null;
  /** Kalıcı koleksiyonların görünürlüğü (config/appIcons); okunana kadar hepsi kapalı. */
  collections: IconCollections;
  prompt: PromptState;
  notice: AppIconNotice;
}

const initialState: AppIconState = {
  ready: false, supported: false, current: 'default', pending: false, season: null, collections: { stars: false }, prompt: 'done', notice: null,
};

const appIconSlice = createSlice({
  name: 'appIcon',
  initialState,
  reducers: {
    appIconLoaded(state, action: PayloadAction<{ supported: boolean; current: string; promptSeen: boolean }>) {
      state.ready = true;
      state.supported = action.payload.supported;
      state.current = action.payload.current;
      state.prompt = action.payload.promptSeen ? 'done' : 'unseen';
    },
    seasonLoaded(state, action: PayloadAction<IconSeason>) {
      state.season = action.payload;
    },
    collectionsLoaded(state, action: PayloadAction<IconCollections>) {
      state.collections = action.payload;
    },
    iconChanged(state, action: PayloadAction<{ current: string; pending: boolean }>) {
      state.current = action.payload.current;
      state.pending = action.payload.pending;
    },
    promptChanged(state, action: PayloadAction<PromptState>) {
      state.prompt = action.payload;
    },
    noticeChanged(state, action: PayloadAction<AppIconNotice>) {
      state.notice = action.payload;
    },
  },
});

export const { appIconLoaded, seasonLoaded, collectionsLoaded, iconChanged, promptChanged, noticeChanged } = appIconSlice.actions;
export default appIconSlice.reducer;
