/**
 * Keşif aksiyonları: Gündem, etiket sayfası ve Teoriler listelerinin sayfa
 * çekicileri (üst bilgiyi store'a yazar), etiketi sessize alma (optimistic).
 */
import { store } from '@/store';
import {
  storyBriefSet, tagHeaderSet, tagMuteSet, theoryStatsSet, trendingFailed, trendingReceived, trendingRequested,
} from '@/store/slices/discoverSlice';
import { getStoryById } from '@/features/story/services/storyReads';
import { logger } from '@/utils/logger';
import type { Page } from '../types';
import { feedApi } from './feedApi';
import { listKeys } from '../utils/listKeys';

const TRENDING_TTL_MS = 5 * 60 * 1000;
type Fetcher = (cursor: string | null) => Promise<Page>;

async function loadTrending(force = false) {
  const { trending } = store.getState().discover;
  if (trending.status === 'loading') return;
  if (!force && trending.status === 'ready' && Date.now() - trending.at < TRENDING_TTL_MS) return;
  store.dispatch(trendingRequested());
  try {
    const { items } = await feedApi.trending();
    store.dispatch(trendingReceived({ items, at: Date.now() }));
  } catch (error) {
    logger.debug('[feed] gündem yüklenemedi:', error);
    store.dispatch(trendingFailed());
  }
}

// useFeedList stabil çekici ister: anahtar başına bir kez kurulur.
const fetchers = new Map<string, Fetcher>();
const memo = (key: string, make: () => Fetcher) => {
  if (!fetchers.has(key)) fetchers.set(key, make());
  return fetchers.get(key)!;
};

const tagFetcher = (tag: string, sort: 'popular' | 'new') => memo(`tag:${tag}:${sort}`, () => async cursor => {
  const page = await feedApi.tag(tag, { sort, cursor });
  if (page.tag) store.dispatch(tagHeaderSet(page.tag));
  return page;
});

/** Profil "Gönderiler": kişinin gönderileri + panosuna yazılanlar. */
const userPostsFetcher = (userId: string) =>
  memo(listKeys.user(userId), () => cursor => feedApi.userPosts(userId, { cursor }));

const theoriesFetcher = (storyId: string, filter: string, chapterId: string | null) =>
  memo(`theories:${storyId}:${filter}:${chapterId ?? ''}`, () => async cursor => {
    const page = await feedApi.theories(storyId, { filter, chapterId, cursor });
    if (!cursor) store.dispatch(theoryStatsSet({ storyId, stats: { total: page.total, chapters: page.chapters ?? [] } }));
    return page;
  });

/** Teoriler başlığı ve bölüm süzgeci için hikâyenin adı ve bölüm kimlikleri (bir kez). */
async function loadStoryBrief(storyId: string) {
  if (store.getState().discover.stories[storyId]) return;
  const story = await getStoryById(storyId).catch(() => null);
  if (story) store.dispatch(storyBriefSet({ storyId, brief: { title: story.title, chapterIds: story.chapterIds ?? [] } }));
}

async function toggleTagMute(tag: string) {
  const muted = !store.getState().discover.tags[tag]?.muted;
  store.dispatch(tagMuteSet({ tag, muted }));
  try {
    await (muted ? feedApi.mute({ tag }) : feedApi.unmute({ tag }));
  } catch (error) {
    store.dispatch(tagMuteSet({ tag, muted: !muted }));
    throw error;
  }
}

export const discoverActions = { loadTrending, tagFetcher, theoriesFetcher, userPostsFetcher, loadStoryBrief, toggleTagMute };
