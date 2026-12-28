import { assertEmailVerified } from '@/features/auth/services/emailVerification';
import { isBlockedTitle } from '@/features/moderation/utils/blockedTitle';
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
import { chapterMetadata, chapterPublication, enoughToPublish, MIN_PUBLISH_WORDS } from './chapterMetadata';
import { chapterCollection, writeChapterSnapshot } from './chapterWrites';
import { applyStoryChange } from './listeners/storyFeedListeners';
import { scheduledRef } from './scheduledChapterReads';
import { forgetStory } from './storyCache';
import { publishSideEffects } from './storyMutations';

/** Yayından düşen bölümler (ekleri silinir); kimlik listesi güvenilir değilse hiçbiri. */
function removedChapterIds(current: Story, chapters: StudioChapter[]) {
  const ids = current.chapterIds;
  if (!ids || ids.length !== current.chaptersCount) return [];
  const kept = new Set(chapters.map(chapter => chapter.id));
  return ids.filter(id => !kept.has(id));
}

/**
 * Yayındaki gövdeler, üstveri ve ilk yayın sayacı tek transaction ile değişir.
 * Planlı bölüm bu yoldan yayınlanmaz: plan sürüyorsa yalnız taslak gider. Planlı bölümün
 * "Şimdi yayınla"sı sunucuda (scheduledPublishNow.ts). Sunucu planlıyı o arada yayınladıysa
 * planlı bölüm listede kalır (yayından düşmesin).
 */
export async function publishChapterDraft(storyId: string, chapters: StudioChapter[]) {
  const user = store.getState().auth.user;
  if (!user) return { success: false, error: i18n.t('studio.publishLoginRequired') };
  try {
    // Yayın başarısız olsa bile yazarın son metni özel taslakta korunur (planlı bölüm hariç).
    const split = await persistChapterDraft(storyId, chapters);
    const planned = split.planned;
    const plannedChapter = planned && (split.scheduled
      ?? { id: planned.chapterId, title: planned.title, content: planned.content });
    const withPlanned = plannedChapter ? [...split.draft, plannedChapter] : split.draft;
    if (!withPlanned.length || split.draft.some(chapter => !chapter.content.trim())) {
      return { success: false, error: i18n.t('studio.publishEmptyChapters') };
    }
    const verified = await assertEmailVerified();
    if (!verified.ok) return { success: false, error: verified.error };
    const db = getFirestore();
    const ref = doc(db, 'stories', storyId);
    const chaptersRef = chapterCollection(storyId, 'chapters');
    const existing = await getDocs(chaptersRef);
    const result = await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref);
      const plan = planned ? await transaction.get(scheduledRef(storyId, planned.chapterId)) : null;
      if (!snapshot.exists()) throw new Error(i18n.t('studio.publishStoryMissing'));
      const current = snapshot.data() as Story;
      if (current.authorId !== user.id) throw new Error(i18n.t('studio.publishNotAuthor'));
      // Plan sürüyorsa yalnız taslak yayınlanır; sunucu planlıyı az önce yayınladıysa o da listede kalır.
      const list = plan?.exists() ? split.draft : withPlanned;
      const publication = chapterPublication(current, list.length);
      if (publication.firstPublish && isBlockedTitle(current.title)) throw new Error(i18n.t('studio.titleProfanity'));
      if (publication.firstPublish && !enoughToPublish(list)) {
        throw new Error(i18n.t('studio.publishTooShort', { min: MIN_PUBLISH_WORDS }));
      }
      const updates = { ...chapterMetadata(list), ...chapterIdentityFields(list), isPublished: true,
        lastNotifiedChapterCount: publication.lastNotifiedChapterCount };
      writeChapterSnapshot(transaction, chaptersRef, list, existing);
      transaction.update(ref, { ...updates, updatedAt: serverTimestamp() });
      if (publication.firstPublish) {
        transaction.update(doc(db, 'users', user.id), { storiesCount: increment(1) });
      }
      return { ...publication, updates, title: current.title, list, removed: removedChapterIds(current, list) };
    });
    forgetStory(storyId);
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
