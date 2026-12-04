import type { FeedTab } from '../types';

/** Store'daki liste anahtarları (store/slices/feedSlice.ts). */
export const listKeys = {
  forYou: 'forYou',
  following: 'following',
  tag: (tag: string, sort: 'popular' | 'new') => `tag:${tag}:${sort}`,
  theories: (storyId: string, filter: string, chapterId?: string | null) =>
    `theories:${storyId}:${filter}:${chapterId ?? ''}`,
  user: (userId: string) => `user:${userId}`,
} as const;

export const tabList = (tab: FeedTab) => (tab === 'following' ? listKeys.following : listKeys.forYou);
