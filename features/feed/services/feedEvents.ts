import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import type { FeedTab, NewPostInput } from '../types';
import { postKind } from '../utils/postKind';

// Akış ölçümü (docs/V4-KODLAMA-PLANI.md "Ölçüm"). Hepsi fire-and-forget:
// analitik hatası kullanıcı aksiyonunu asla bekletmez ya da bozmaz.
const log = (name: string, params: Record<string, string | number>) => {
  logEvent(getAnalytics(), name, params).catch(() => {});
};

/** Akış'tan hikâyeye geçişin kaynağı: gönderi eki, olay kartı, öneri kartı, liste sonu rafı. */
export type FeedStoryOpenSource = 'attachment' | 'event' | 'suggestion' | 'end_shelf';

/** `feed_story_open`: Akış'tan hikâyeye geçiş. */
export function trackFeedStoryOpen(storyId: string, source: FeedStoryOpenSource) {
  log('feed_story_open', { story_id: storyId, src: source });
}

/** `feed_view`: Akış sekmesi göründü (odaklanınca ve sekme değişince). */
export function trackFeedView(tab: FeedTab) {
  log('feed_view', { tab });
}

/** `feed_post_create`: gönderi ya da yanıt yayınlandı. */
export function trackFeedPostCreate(input: NewPostInput) {
  log('feed_post_create', { kind: postKind(input), chapter_link: input.chapterLink ? 1 : 0 });
}

/** `feed_post_open`: gönderi detayı açıldı. */
export function trackFeedPostOpen(postId: string) {
  log('feed_post_open', { post_id: postId });
}

/** `spoiler_reveal`: örtü "Yine de göster" ile kaldırıldı. */
export function trackSpoilerReveal(postId: string, theory: boolean) {
  log('spoiler_reveal', { post_id: postId, theory: theory ? 1 : 0 });
}
