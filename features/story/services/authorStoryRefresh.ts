import { store } from '@/store';
import { rememberDraftSummary } from '@/store/slices/storyDraftSlice';
import { patchStory } from '@/store/slices/storySlice';
import { logger } from '@/utils/logger';
import { doc, getDoc, getFirestore } from '@react-native-firebase/firestore';
import type { DraftSummary } from './chapterMetadata';
import { chapterCollection } from './chapterWrites';
import { storyFromSnapshot } from './listeners/storySnapshot';

/**
 * Stüdyo listesindeki tek hikâyeyi sunucudan tazeler. Planlı bölümü sunucu
 * yayınlayınca (ya da 3 denemede yayınlayamayınca) `chaptersCount`,
 * `chapterIds` ve `nextChapter` değişir; Stüdyo kartı ("1 planlı", bölüm
 * listesi) bayat kalmasın diye yalnız o hikâye ve taslak özeti yeniden okunur.
 */
export async function refreshAuthorStory(storyId: string) {
  try {
    const [snapshot, meta] = await Promise.all([
      getDoc(doc(getFirestore(), 'stories', storyId)),
      getDoc(doc(chapterCollection(storyId, 'draftChapters'), '_meta'))]);
    if (!snapshot.exists()) return;
    const ownerId = store.getState().auth.user?.id;
    if (ownerId && meta.exists()) {
      store.dispatch(rememberDraftSummary({ ownerId, storyId, summary: meta.data() as DraftSummary }));
    }
    const fresh = await storyFromSnapshot(snapshot);
    const list = store.getState().story.userStories;
    if (!list.some(story => story.id === storyId)) return;
    store.dispatch(patchStory({ userStories: list.map(story => (story.id === storyId ? fresh : story)) }));
  } catch (error) {
    logger.debug('Author story refresh failed:', error);
  }
}
