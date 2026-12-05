/**
 * Spoiler kalkanı için okuma ilerlemesi: hikâye başına bir kez cihazdan /
 * Firestore'dan okunur (getReadingProgress), store'da tutulur. Okuyucu
 * ilerleme kaydettikçe `noteReading` ile güncellenir.
 */
import { store } from '@/store';
import { progressFailed, progressKnown, progressRequested } from '@/store/slices/spoilerSlice';
import { getReadingProgress } from '@/features/story/services/readingProgress/record';
import { reachedFrom } from '../utils/spoiler';

/** İdempotent: bilinen ya da yolda olan hikâye için istek atılmaz. */
export async function ensureProgress(storyId: string) {
  const state = store.getState();
  if (state.spoiler.reached[storyId] !== undefined || state.spoiler.pending[storyId]) return;
  if (!state.auth.user?.id) {
    store.dispatch(progressKnown({ storyId, reached: 0 }));
    return;
  }
  const shelf = state.story.continueReading.find(entry => entry.story.id === storyId);
  if (shelf) {
    store.dispatch(progressKnown({ storyId, reached: reachedFrom(shelf.chapterIndex) }));
    return;
  }
  store.dispatch(progressRequested(storyId));
  try {
    const progress = await getReadingProgress(storyId);
    store.dispatch(progressKnown({ storyId, reached: reachedFrom(progress?.chapterIndex) }));
  } catch {
    store.dispatch(progressFailed(storyId));
  }
}

/** Okuyucu bir bölüme geldi: o bölüme kadarki spoiler örtüleri kalkar. */
export function noteReading(storyId: string, chapterIndex: number) {
  store.dispatch(progressKnown({ storyId, reached: reachedFrom(chapterIndex) }));
}
