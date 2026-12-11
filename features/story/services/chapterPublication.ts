import { assertEmailVerified } from '@/features/auth/services/emailVerification';
import i18n from '@/i18n';
import { store } from '@/store';
import { notificationActions } from '@/store/notificationStore';
import type { Story } from '@/types';
import { logger } from '@/utils/logger';
import { doc, getDocs, getFirestore, increment, runTransaction, serverTimestamp } from '@react-native-firebase/firestore';
import type { StudioChapter } from '../utils/chapterContent';
import { chapterIdentityFields } from '../utils/chapterIdentity';
import { deleteChapterExtras } from './chapterExtrasWrites';
import { persistChapterDraft } from './chapterDraftStorage';
import { changedChapters, reanchorChapters } from './paragraphReanchor';
import { chapterMetadata, chapterPublication } from './chapterMetadata';
import { chapterCollection, writeChapterSnapshot } from './chapterWrites';
import { applyStoryChange } from './listeners/storyFeedListeners';
import { rememberScheduled, scheduledRef } from './scheduledChapterReads';
import { forgetStory } from './storyCache';
import { publishSideEffects } from './storyMutations';

type Options = {
  /** "Şimdi yayınla" (planlı bölüm menüsü): planlı bölüm de yayına girer, plan kapanır. */
  withScheduled?: boolean;
};

/** Yayından düşen bölümler (ekleri silinir); kimlik listesi güvenilir değilse hiçbiri. */
function removedChapterIds(current: Story, chapters: StudioChapter[]) {
  const ids = current.chapterIds;
  if (!ids || ids.length !== current.chaptersCount) return [];
  const kept = new Set(chapters.map(chapter => chapter.id));
  return ids.filter(id => !kept.has(id));
}

/**
 * Yayındaki gövdeler, üstveri ve ilk yayın sayacı tek transaction ile değişir.
 * Planlı bölüm yalnız `withScheduled` ile yayınlanır; o zaman aynı transaction'da
 * taslağa eklenir, `nextChapter` null olur ve planlı doküman silinir. Planlı
 * doküman o arada kalktıysa (sunucu yayınladı) "Bölüm az önce yayınlandı".
 */
export async function publishChapterDraft(storyId: string, chapters: StudioChapter[], options: Options = {}) {
  const user = store.getState().auth.user;
  if (!user) return { success: false, error: i18n.t('studio.publishLoginRequired') };
  const alreadyPublished = i18n.t('studio.scheduleAlreadyPublished');
  try {
    // Yayın başarısız olsa bile yazarın son metni özel taslakta korunur (planlı bölüm hariç).
    const split = await persistChapterDraft(storyId, chapters);
    const planned = split.planned;
    if (options.withScheduled && !planned) return { success: false, error: alreadyPublished };
    const plannedChapter = planned && (split.scheduled
      ?? { id: planned.chapterId, title: planned.title, content: planned.content });
    const withPlanned = plannedChapter ? [...split.draft, plannedChapter] : split.draft;
    if (!withPlanned.length || (options.withScheduled ? withPlanned : split.draft).some(chapter => !chapter.content.trim())) {
      return { success: false, error: i18n.t('studio.publishEmptyChapters') };
    }
    const verified = await assertEmailVerified();
    if (!verified.ok) return { success: false, error: verified.error };
    const db = getFirestore();
    const ref = doc(db, 'stories', storyId);
    const chaptersRef = chapterCollection(storyId, 'chapters');
    const draftRef = chapterCollection(storyId, 'draftChapters');
    const [existing, existingDraft] = await Promise.all([getDocs(chaptersRef), getDocs(draftRef)]);
    const result = await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref);
      const plan = planned ? await transaction.get(scheduledRef(storyId, planned.chapterId)) : null;
      if (!snapshot.exists()) throw new Error(i18n.t('studio.publishStoryMissing'));
      const current = snapshot.data() as Story;
      if (current.authorId !== user.id) throw new Error(i18n.t('studio.publishNotAuthor'));
      const planLive = !!plan?.exists();
      if (options.withScheduled && !planLive) throw new Error(alreadyPublished);
      // Plan sürüyorsa yalnız taslak yayınlanır; sunucu planlıyı az önce yayınladıysa o da listede kalır.
      const list = planLive && !options.withScheduled ? split.draft : withPlanned;
      const publication = chapterPublication(current, list.length);
      const updates = { ...chapterMetadata(list), ...chapterIdentityFields(list), isPublished: true,
        lastNotifiedChapterCount: publication.lastNotifiedChapterCount,
        ...(options.withScheduled ? { nextChapter: null } : {}) };
      writeChapterSnapshot(transaction, chaptersRef, list, existing);
      if (options.withScheduled && plan) {
        writeChapterSnapshot(transaction, draftRef, list, existingDraft);
        transaction.set(doc(draftRef, '_meta'), { ...chapterMetadata(list), updatedAt: serverTimestamp() }, {});
        transaction.delete(plan.ref);
      }
      transaction.update(ref, { ...updates, updatedAt: serverTimestamp() });
      if (publication.firstPublish) {
        transaction.update(doc(db, 'users', user.id), { storiesCount: increment(1) });
      }
      return { ...publication, updates, title: current.title, list, removed: removedChapterIds(current, list) };
    });
    forgetStory(storyId);
    if (options.withScheduled) rememberScheduled(storyId, null);
    const edited = changedChapters(result.list, existing);
    if (edited.length) void reanchorChapters(storyId, edited);
    result.removed.forEach(chapterId => void deleteChapterExtras(storyId, chapterId));
    applyStoryChange(storyId, result.updates);
    if (result.firstPublish) publishSideEffects(user, storyId, result.title);
    else if (result.newChapterNumber) {
      void notificationActions.announceStory(user.id,
        user.displayName || user.username || i18n.t('notifications.anAuthorYouFollow'),
        storyId, result.title, 'new_chapter', result.newChapterNumber);
    }
    return { success: true };
  } catch (error) {
    logger.error('Bölüm yayını tamamlanamadı:', error);
    return { success: false, error: error instanceof Error ? error.message : i18n.t('studio.publishError') };
  }
}
