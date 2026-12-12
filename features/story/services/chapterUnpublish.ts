import i18n from '@/i18n';
import { store } from '@/store';
import { clearStorySections } from '@/store/slices/storyPageSlice';
import type { Story } from '@/types';
import { logger } from '@/utils/logger';
import { doc, getDocs, getFirestore, runTransaction, serverTimestamp } from '@react-native-firebase/firestore';
import { chapterIdentityFields } from '../utils/chapterIdentity';
import { deleteChapterComments, deleteChapterStats } from './chapterCleanup';
import { deleteChapterExtras } from './chapterExtrasWrites';
import { chapterMetadata } from './chapterMetadata';
import { loadAllChapters } from './chapters';
import { chapterCollection, writeChapterSnapshot } from './chapterWrites';
import { queueChapterWrite } from './chapterWriteQueue';
import { applyStoryChange } from './listeners/storyFeedListeners';
import { forgetStory } from './storyCache';

export type UnpublishResult = { success: true } | { success: false; error: string };

/**
 * Yayındaki bölümü HEMEN yayından kaldırır (editörde "Bölümü sil", onaylı).
 * Kalan bölümler yayındaki hâlleriyle yeniden yazılır (taslaktaki düzenlemeler
 * yayına girmez); hikâye üstverisi (chapterTitles, chaptersCount, chapterIds…)
 * 3.0.1'in yayınıyla aynı şekilde aynı transaction'da değişir. Planlı bölümün
 * numarasını Akış senkronu düzeltir (bölüm sayısı değişti: needsRenumber). Sonra bölümün ekleri, anketi, yorumları ve
 * sayaçları silinir (en iyi çaba; yayından kalkma bunlara bağlı değil).
 */
export function unpublishChapter(storyId: string, chapterId: string): Promise<UnpublishResult> {
  return queueChapterWrite(storyId, () => run(storyId, chapterId));
}

async function run(storyId: string, chapterId: string): Promise<UnpublishResult> {
  const userId = store.getState().auth.user?.id;
  if (!userId) return { success: false, error: i18n.t('studio.publishLoginRequired') };
  try {
    const db = getFirestore();
    const ref = doc(db, 'stories', storyId);
    const chaptersRef = chapterCollection(storyId, 'chapters');
    const result = await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists()) throw new Error(i18n.t('studio.publishStoryMissing'));
      const current = { id: storyId, ...snapshot.data() } as Story;
      if (current.authorId !== userId) throw new Error(i18n.t('studio.publishNotAuthor'));
      // Transaction içinde sorgu yok: bölümler önceden okunur, hikâye dokümanı kilitlenir.
      const [published, existing] = await Promise.all([loadAllChapters(storyId, current), getDocs(chaptersRef)]);
      const index = published.findIndex(chapter => chapter.id === chapterId);
      if (index < 0) return { removed: false as const };
      const list = published.filter(chapter => chapter.id !== chapterId);
      if (list.length === 0) throw new Error(i18n.t('studio.cannotDeleteMessage'));
      const updates: Partial<Story> = { ...chapterMetadata(list), ...chapterIdentityFields(list) };
      writeChapterSnapshot(transaction, chaptersRef, list, existing);
      transaction.update(ref, { ...updates, updatedAt: serverTimestamp() });
      return { removed: true as const, index, updates };
    });
    if (!result.removed) return { success: true };
    forgetStory(storyId);
    applyStoryChange(storyId, result.updates);
    store.dispatch(clearStorySections(storyId));
    void cleanup(storyId, chapterId, result.index);
    return { success: true };
  } catch (error) {
    logger.error('Bölüm yayından kaldırılamadı:', error);
    return { success: false, error: error instanceof Error ? error.message : i18n.t('studio.publishError') };
  }
}

async function cleanup(storyId: string, chapterId: string, index: number) {
  await deleteChapterExtras(storyId, chapterId);
  await deleteChapterComments(storyId, chapterId, index);
  await deleteChapterStats(storyId, chapterId);
}
