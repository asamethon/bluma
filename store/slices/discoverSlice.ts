import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { TagHeader, TrendingTag } from '@/features/feed/types';
import { feedReset } from './feedSlice';

/**
 * Keşif verisi (Gündem, etiket başlıkları, Teoriler sayıları). Gönderiler
 * ve listeler feedSlice'ta; burada yalnız listelerin üst bilgisi durur.
 */
export type TheoryStats = { total: number; chapters: { number: number; count: number }[] };
export type StoryBrief = { title: string; chapterIds: string[] };

interface DiscoverState {
  trending: { items: TrendingTag[]; status: 'idle' | 'loading' | 'ready' | 'error'; at: number };
  tags: Record<string, TagHeader>;
  theories: Record<string, TheoryStats>;
  stories: Record<string, StoryBrief>;
}

const initialState: DiscoverState = {
  trending: { items: [], status: 'idle', at: 0 }, tags: {}, theories: {}, stories: {},
};

const discoverSlice = createSlice({
  name: 'discover',
  initialState,
  reducers: {
    trendingRequested(state) {
      state.trending.status = 'loading';
    },
    trendingReceived(state, action: PayloadAction<{ items: TrendingTag[]; at: number }>) {
      state.trending = { items: action.payload.items, status: 'ready', at: action.payload.at };
    },
    trendingFailed(state) {
      state.trending.status = state.trending.items.length ? 'ready' : 'error';
    },
    tagHeaderSet(state, action: PayloadAction<TagHeader>) {
      state.tags[action.payload.name] = action.payload;
    },
    tagMuteSet(state, action: PayloadAction<{ tag: string; muted: boolean }>) {
      const header = state.tags[action.payload.tag];
      if (header) header.muted = action.payload.muted;
    },
    theoryStatsSet(state, action: PayloadAction<{ storyId: string; stats: TheoryStats }>) {
      state.theories[action.payload.storyId] = action.payload.stats;
    },
    storyBriefSet(state, action: PayloadAction<{ storyId: string; brief: StoryBrief }>) {
      state.stories[action.payload.storyId] = action.payload.brief;
    },
  },
  extraReducers: builder => {
    builder.addCase(feedReset, () => initialState);
  },
});

export const {
  trendingRequested, trendingReceived, trendingFailed, tagHeaderSet, tagMuteSet, theoryStatsSet, storyBriefSet,
} = discoverSlice.actions;
export default discoverSlice.reducer;
