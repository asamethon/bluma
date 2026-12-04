import { getAnalytics, logEvent } from '@react-native-firebase/analytics';

/** Akış'tan hikâyeye geçişin kaynağı: gönderi eki, olay kartı, öneri kartı, liste sonu rafı. */
export type FeedStoryOpenSource = 'attachment' | 'event' | 'suggestion' | 'end_shelf';

/** `feed_story_open` (docs/V4-KODLAMA-PLANI.md "Ölçüm"). Fire-and-forget. */
export function trackFeedStoryOpen(storyId: string, source: FeedStoryOpenSource) {
  logEvent(getAnalytics(), 'feed_story_open', { story_id: storyId, src: source }).catch(() => {});
}
