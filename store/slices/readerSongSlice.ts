import type { ChapterSong } from '@/types';
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/**
 * Bluma içinde çalan bölüm şarkısı (v4 Faz 3). Apple Music MusicBar'da,
 * YouTube bölüm başında metinle kayan kendi alanında (ekrandan çıkınca MusicBar). Spotify burada hiç yer almaz:
 * yalnız bağlantıdır.
 */
export type NowPlaying = Pick<ChapterSong, 'trackId' | 'title' | 'artist' | 'artworkUrl' | 'durationMs'> & {
  path: 'appleMusic' | 'youtube';
  status: 'loading' | 'playing' | 'paused';
};

/**
 * YouTube müzik alanı. `phase`: sunucu eşleşmesi (aranıyor, hazır, sırada,
 * bulunamadı, hata). `size`: kompakt 200×200, geniş 16:9, kapalı 60 pt satır
 * (oynatıcı sökülür, şarkı durur). `backgroundStopped`: uygulama arka plana
 * geçince durdu ("Devam et").
 */
export type YouTubeArea = {
  trackId: number;
  phase: 'resolving' | 'ready' | 'queued' | 'no_match' | 'error' | 'unplayable';
  videoId: string | null;
  size: 'compact' | 'wide' | 'closed';
  backgroundStopped: boolean;
};

/** Apple Music yolu kullanılamadı: kart altında YouTube'a geçiş notu. */
export type MusicNoticeReason = 'no_subscription' | 'denied' | 'not_in_region' | 'error';

/** Native testler › Apple Music sahte durumu (simülatör / iç build; kalıcı değil). */
export type AppleMusicFake = 'off' | 'connect' | 'connectDeny' | 'noSubscription' | 'notInRegion' | 'ok';

interface ReaderSongState {
  nowPlaying: NowPlaying | null;
  /** Saniye cinsinden konum ve süre (MusicBar ilerleme çizgisi). */
  progress: { time: number; duration: number };
  notice: { trackId: number; reason: MusicNoticeReason } | null;
  appleMusicFake: AppleMusicFake;
  youtube: YouTubeArea | null;
}

const initialState: ReaderSongState = {
  nowPlaying: null,
  progress: { time: 0, duration: 0 },
  notice: null,
  appleMusicFake: 'off',
  youtube: null,
};

const readerSongSlice = createSlice({
  name: 'readerSong',
  initialState,
  reducers: {
    setNowPlaying(state, action: PayloadAction<NowPlaying | null>) {
      state.nowPlaying = action.payload;
      state.progress = { time: 0, duration: (action.payload?.durationMs ?? 0) / 1000 };
    },
    setSongStatus(state, action: PayloadAction<NowPlaying['status']>) {
      if (state.nowPlaying) state.nowPlaying.status = action.payload;
    },
    setSongProgress(state, action: PayloadAction<{ time: number; duration: number }>) {
      state.progress = action.payload;
    },
    setMusicNotice(state, action: PayloadAction<ReaderSongState['notice']>) {
      state.notice = action.payload;
    },
    setAppleMusicFake(state, action: PayloadAction<AppleMusicFake>) {
      state.appleMusicFake = action.payload;
    },
    setYouTubeArea(state, action: PayloadAction<YouTubeArea | null>) {
      state.youtube = action.payload;
    },
    patchYouTubeArea(state, action: PayloadAction<Partial<Omit<YouTubeArea, 'trackId'>>>) {
      if (state.youtube) Object.assign(state.youtube, action.payload);
    },
  },
});

export const {
  setNowPlaying, setSongStatus, setSongProgress, setMusicNotice, setAppleMusicFake, setYouTubeArea, patchYouTubeArea,
} = readerSongSlice.actions;
export default readerSongSlice.reducer;
