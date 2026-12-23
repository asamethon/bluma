import i18n from '@/i18n';
import { createSingleFlight } from '@/lib/singleFlight';
import { store } from '@/store';
import type { Story } from '@/types';
import { logger } from '@/utils/logger';
import {
  collection, deleteDoc, doc, getDoc, getDocs, getFirestore, serverTimestamp, updateDoc, writeBatch,
  type DocumentReference,
} from '@react-native-firebase/firestore';
import { applyStoryChange } from './listeners/storyFeedListeners';
import { forgetStory } from './storyCache';
import { updateUserStoriesCount } from './storyMutations';
import { forgetDraftSummary } from '@/store/slices/storyDraftSlice';

type DeleteResult = { success: boolean; error?: string };

/** Aynı hikâye için eşzamanlı ikinci silme (çift dokunuş, hesap silme) ilkini bekler. */
const runDeletion = createSingleFlight<DeleteResult>();

async function nestedReferences(storyId: string, group: 'chapters' | 'chapterStats' | 'comments') {
  const db = getFirestore();
  const documents = await getDocs(collection(db, 'stories', storyId, group));
  return Promise.all(documents.docs.map(async item => {
    const likes = await getDocs(collection(db, 'stories', storyId, group, item.id, 'likes'));
    return [...likes.docs.map(like => like.ref), item.ref];
  }));
}

/** Parçalar SIRAYLA silinir: hata olursa kalanlar bir sonraki denemede yeniden toplanır. */
async function deleteReferences(references: DocumentReference[]) {
  const db = getFirestore();
  for (let start = 0; start < references.length; start += 500) {
    const batch = writeBatch(db);
    references.slice(start, start + 500).forEach(reference => batch.delete(reference));
    await batch.commit();
  }
}

async function subcollectionReferences(storyId: string) {
  const db = getFirestore();
  const [likes, views, subscribers, chapters, chapterStats, comments, drafts, extras] = await Promise.all([
    getDocs(collection(db, 'stories', storyId, 'likes')),
    getDocs(collection(db, 'stories', storyId, 'views')),
    getDocs(collection(db, 'stories', storyId, 'subscribers')),
    nestedReferences(storyId, 'chapters'),
    nestedReferences(storyId, 'chapterStats'),
    nestedReferences(storyId, 'comments'),
    getDocs(collection(db, 'stories', storyId, 'draftChapters')),
    getDocs(collection(db, 'stories', storyId, 'chapterExtras')),
  ]);
  return [
    ...likes.docs.map(item => item.ref),
    ...views.docs.map(item => item.ref),
    ...subscribers.docs.map(item => item.ref),
    ...chapters.flat(),
    ...chapterStats.flat(),
    ...comments.flat(),
    ...drafts.docs.map(item => item.ref),
    ...extras.docs.map(item => item.ref),
  ];
}

function forgetLocally(storyId: string) {
  forgetStory(storyId);
  store.dispatch(forgetDraftSummary(storyId));
  applyStoryChange(storyId, null);
}

/**
 * Hikâyeyi siler. Sıra: (1) yayından çek ve `deletingAt` ile işaretle (silme
 * yarıda kalsa da okur yarım hikâye görmez), (2) alt koleksiyonları sırayla
 * sil, (3) hikâye dokümanını sil. Tekrar denenebilir: hikâye zaten yoksa
 * başarı sayılır, yarım kalmışsa kalanlar toplanıp silme tamamlanır.
 */
async function performDelete(storyId: string): Promise<DeleteResult> {
  const userId = store.getState().auth.user?.id;
  if (!userId) return { success: false, error: i18n.t('errors.loginRequired') };
  const reference = doc(getFirestore(), 'stories', storyId);
  try {
    const snapshot = await getDoc(reference);
    if (!snapshot.exists()) {
      forgetLocally(storyId);
      return { success: true };
    }
    const story = snapshot.data() as Story;
    let countPending = !!story.isPublished;
    if (!story.deletingAt) {
      try {
        await updateDoc(reference, { isPublished: false, deletingAt: serverTimestamp() });
        if (countPending) {
          countPending = false;
          await updateUserStoriesCount(userId, -1);
        }
      } catch (error) {
        // İşaret yazılamazsa (ör. banlı cihaz) silme yine denenir; sayaç sonda düşer.
        logger.warn('Story delete mark failed, continuing:', error);
      }
    }
    await deleteReferences(await subcollectionReferences(storyId));
    await deleteDoc(reference);
    if (countPending) await updateUserStoriesCount(userId, -1);
    forgetLocally(storyId);
    return { success: true };
  } catch (error) {
    // Başka bir istemci (ör. aynı hesap başka cihazda) silmeyi bitirmiş olabilir.
    const gone = await getDoc(reference).then(item => !item.exists()).catch(() => false);
    if (gone) {
      forgetLocally(storyId);
      return { success: true };
    }
    logger.error('Delete story error:', error);
    return { success: false, error: error instanceof Error ? error.message : i18n.t('story.deleteFailed') };
  }
}

export function deleteStory(storyId: string) {
  return runDeletion(storyId, () => performDelete(storyId));
}
