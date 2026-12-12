import i18n from '@/i18n';
import { store } from '@/store';
import { rememberDraftSummary } from '@/store/slices/storyDraftSlice';
import type { ScheduledChapterInfo, Story } from '@/types';
import { logger } from '@/utils/logger';
import { doc, getDoc, getDocs, getFirestore, runTransaction, serverTimestamp, Timestamp,
  writeBatch } from '@react-native-firebase/firestore';
import type { StudioChapter } from '../utils/chapterContent';
import { nextChapterOf, publishTimeError, scheduleBlocker, scheduledBody,
  type ScheduleBlocker } from '../utils/scheduledDraft';
import { loadChapterDraft } from './chapterDraftStorage';
import { deleteChapterExtras } from './chapterExtrasWrites';
import { chapterMetadata } from './chapterMetadata';
import { publishChapterDraft } from './chapterPublication';
import { queueChapterWrite } from './chapterWriteQueue';
import { chapterCollection, writeChapterSnapshot } from './chapterWrites';
import { readScheduledChapter, rememberScheduled, scheduledRef } from './scheduledChapterReads';

/**
 * Planlı yayın, yazar tarafı (docs/V4-FAZ4-PLANI.md §3 "Yazar işlemleri").
 * Yayını sunucu yapar; istemci yalnız planı kurar, değiştirir, iptal eder ya da
 * "Şimdi yayınla" der. Hepsi otomatik kayıtla aynı kuyruktan geçer.
 */

export type ScheduleResult = { success: true } | { success: false; error: string };

export const BLOCKER_KEYS: Record<ScheduleBlocker, string> = {
  not_published: 'studio.scheduleFirstChapter',
  not_last: 'studio.scheduleOnlyNew',
  not_new: 'studio.scheduleOnlyNew',
  empty: 'studio.publishEmptyChapters',
  exists: 'studio.scheduleExists',
};

const storyRef = (storyId: string) => doc(getFirestore(), 'stories', storyId);
const fail = (key: string): ScheduleResult => ({ success: false, error: i18n.t(key) });
const ownerId = () => store.getState().auth.user?.id;

async function guarded(storyId: string, label: string, work: () => Promise<ScheduleResult>) {
  if (!ownerId()) return fail('studio.draftLoginRequired');
  try {
    return await queueChapterWrite(storyId, work);
  } catch (error) {
    logger.warn(`Scheduled chapter ${label} failed:`, error);
    return { success: false as const, error: error instanceof Error && error.message ? error.message : i18n.t('studio.publishError') };
  }
}

/**
 * Planla: tek batch'te planlı doküman, bölümden arındırılmış taslak + `_meta`
 * ve `stories.nextChapter`. `minLeadMs` yalnız Native testler içindir.
 */
export function scheduleChapter(storyId: string, chapters: StudioChapter[], chapterId: string,
  schedule: { publishAt: number; premiere: boolean }, options: { minLeadMs?: number } = {}) {
  return guarded(storyId, 'schedule', async () => {
    const timeError = publishTimeError(schedule.publishAt, Date.now(), options.minLeadMs);
    if (timeError) return fail(timeError === 'too_soon' ? 'studio.scheduleTooSoon' : 'studio.scheduleTooLate');
    const draftRef = chapterCollection(storyId, 'draftChapters');
    const [story, existing, planned] = await Promise.all([
      getDoc(storyRef(storyId)), getDocs(draftRef), readScheduledChapter(storyId)]);
    const data = (story.data() ?? {}) as Story;
    const blocker = scheduleBlocker({ chapters, chapterId, story: data, scheduledId: planned?.chapterId ?? null });
    if (blocker) return fail(BLOCKER_KEYS[blocker]);
    const chapter = chapters[chapters.length - 1];
    const draft = chapters.slice(0, -1).map(({ id, title, content }) => ({ id, title, content }));
    const publishAt = Timestamp.fromMillis(schedule.publishAt);
    const batch = writeBatch(getFirestore());
    batch.set(scheduledRef(storyId, chapterId), { ...scheduledBody(chapter), publishAt,
      premiere: schedule.premiere, updatedAt: serverTimestamp() });
    writeChapterSnapshot(batch, draftRef, draft, existing);
    batch.set(doc(draftRef, '_meta'), { ...chapterMetadata(draft), updatedAt: serverTimestamp() });
    batch.update(storyRef(storyId), {
      nextChapter: { ...nextChapterOf(chapter, draft.length + 1, schedule), publishAt },
    });
    await batch.commit();
    const user = ownerId();
    if (user) store.dispatch(rememberDraftSummary({ ownerId: user, storyId, summary: chapterMetadata(draft) }));
    rememberScheduled(storyId, { ...scheduledBody(chapter), chapterId, ...schedule });
    return { success: true };
  });
}

/** Zamanı ya da prömiyeri değiştir: iki doküman aynı transaction'da; plan yoksa "az önce yayınlandı". */
function updatePlan(storyId: string, patch: Partial<{ publishAt: number; premiere: boolean }>, label: string) {
  return guarded(storyId, label, async () => {
    const planned = await readScheduledChapter(storyId);
    if (!planned) return fail('studio.scheduleAlreadyPublished');
    const next: ScheduledChapterInfo = { ...planned, ...patch };
    await runTransaction(getFirestore(), async transaction => {
      const story = await transaction.get(storyRef(storyId));
      const plan = await transaction.get(scheduledRef(storyId, planned.chapterId));
      if (!plan.exists()) throw new Error(i18n.t('studio.scheduleAlreadyPublished'));
      const current = (story.data() as Story | undefined)?.nextChapter;
      const number = typeof current?.number === 'number' ? current.number : ((story.data() as Story).chaptersCount ?? 0) + 1;
      const publishAt = Timestamp.fromMillis(next.publishAt);
      transaction.update(plan.ref, { publishAt, premiere: next.premiere, updatedAt: serverTimestamp() });
      transaction.update(story.ref, { nextChapter: {
        ...nextChapterOf({ id: next.chapterId, title: next.title }, number, next), publishAt } });
    });
    rememberScheduled(storyId, next);
    return { success: true };
  });
}

export function rescheduleChapter(storyId: string, publishAt: number, options: { minLeadMs?: number } = {}) {
  const timeError = publishTimeError(publishAt, Date.now(), options.minLeadMs);
  if (timeError) return Promise.resolve(fail(timeError === 'too_soon' ? 'studio.scheduleTooSoon' : 'studio.scheduleTooLate'));
  return updatePlan(storyId, { publishAt }, 'reschedule');
}

export function setScheduledPremiere(storyId: string, premiere: boolean) {
  return updatePlan(storyId, { premiere }, 'premiere');
}

/**
 * Planı iptal et (`keepChapter`) ya da planlı bölümü sil: planlı doküman
 * silinir, `nextChapter` null olur; iptalde bölüm taslağın sonuna döner.
 */
function closePlan(storyId: string, keepChapter: boolean) {
  return guarded(storyId, keepChapter ? 'cancel' : 'discard', async () => {
    const draftRef = chapterCollection(storyId, 'draftChapters');
    const [planned, existing, draft] = await Promise.all([
      readScheduledChapter(storyId), getDocs(draftRef), loadChapterDraft(storyId)]);
    if (!planned) return fail('studio.scheduleAlreadyPublished');
    const chapters = [...(draft ?? []).filter(item => item.id !== planned.chapterId),
      ...(keepChapter ? [{ id: planned.chapterId, title: planned.title, content: planned.content }] : [])];
    await runTransaction(getFirestore(), async transaction => {
      const plan = await transaction.get(scheduledRef(storyId, planned.chapterId));
      if (!plan.exists()) throw new Error(i18n.t('studio.scheduleAlreadyPublished'));
      writeChapterSnapshot(transaction, draftRef, chapters, existing);
      transaction.set(doc(draftRef, '_meta'), { ...chapterMetadata(chapters), updatedAt: serverTimestamp() }, {});
      transaction.delete(plan.ref);
      transaction.update(storyRef(storyId), { nextChapter: null });
    });
    rememberScheduled(storyId, null);
    const user = ownerId();
    if (user) store.dispatch(rememberDraftSummary({ ownerId: user, storyId, summary: chapterMetadata(chapters) }));
    if (!keepChapter) void deleteChapterExtras(storyId, planned.chapterId);
    return { success: true };
  });
}

export const cancelScheduledChapter = (storyId: string) => closePlan(storyId, true);

/** Editörde planlı bölüm silinince: plan kapanır, bölüm taslağa dönmez, ekleri silinir. */
export const discardScheduledChapter = (storyId: string) => closePlan(storyId, false);

/** "Şimdi yayınla": bugünkü yayın, taslağa planlı bölüm eklenerek (bkz. publishChapterDraft). */
export function publishScheduledNow(storyId: string, chapters: StudioChapter[]): Promise<ScheduleResult> {
  return queueChapterWrite(storyId, () => publishChapterDraft(storyId, chapters, { withScheduled: true }))
    .then(result => (result.success ? { success: true as const } : { success: false as const, error: result.error ?? '' }));
}
