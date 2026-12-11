import i18n from '@/i18n';
import { store } from '@/store';
import { rememberDraftSummary, replaceDraftSummaries } from '@/store/slices/storyDraftSlice';
import type { ScheduledChapterInfo } from '@/types';
import { doc, getDoc, getDocs, runTransaction, serverTimestamp, writeBatch } from '@react-native-firebase/firestore';
import type { StudioChapter } from '../utils/chapterContent';
import { scheduledBody, scheduledEdited, splitScheduled, type ScheduledSplit } from '../utils/scheduledDraft';
import { chapterMetadata, type DraftSummary } from './chapterMetadata';
import { chapterCollection, writeChapterSnapshot, type Writer } from './chapterWrites';
import { readScheduledChapter, scheduledRef } from './scheduledChapterReads';

/** Kaydın sonucu: taslağa yazılan bölümler ve (varsa) sunucudaki planlı bölüm. */
export type DraftSplit = ScheduledSplit & { planned: ScheduledChapterInfo | null };

/**
 * Otomatik kayıt. Planlı bölüm `draftChapters`'a ASLA yazılmaz (eski editör
 * taslağı olduğu gibi yayınlıyor): sunucudaki plan okunur, o bölüm taslaktan
 * ayrılır ve düzenlemesi `scheduledChapters`'a gider. Plan varken yazım
 * transaction'dır: sunucu bölümü o arada yayınladıysa (doküman silindi) bölüm
 * taslağa döner, yayındaki hâli taslaktan silinmez.
 */
export async function persistChapterDraft(storyId: string, chapters: StudioChapter[]): Promise<DraftSplit> {
  const ownerId = store.getState().auth.user?.id;
  if (!ownerId) throw new Error(i18n.t('studio.draftLoginRequired'));
  const ref = chapterCollection(storyId, 'draftChapters');
  const [existing, planned] = await Promise.all([getDocs(ref), readScheduledChapter(storyId)]);
  const split = splitScheduled(chapters, planned?.chapterId ?? null);
  const write = (writer: Writer, draft: StudioChapter[]) => {
    writeChapterSnapshot(writer, ref, draft, existing);
    writer.set(doc(ref, '_meta'), { ...chapterMetadata(draft), updatedAt: serverTimestamp() }, {});
  };
  const result: DraftSplit = planned
    ? await runTransaction(ref.firestore, async transaction => {
      const live = await transaction.get(scheduledRef(storyId, planned.chapterId));
      if (!live.exists()) {
        const draft = splitScheduled(chapters, null).draft;
        write(transaction, draft);
        return { draft, scheduled: null, planned: null };
      }
      write(transaction, split.draft);
      if (split.scheduled && scheduledEdited(split.scheduled, planned)) {
        const { title, content, wordCount } = scheduledBody(split.scheduled);
        transaction.update(live.ref, { title, content, wordCount, updatedAt: serverTimestamp() });
      }
      return { ...split, planned };
    })
    : await (async () => {
      const batch = writeBatch(ref.firestore);
      write(batch, split.draft);
      await batch.commit();
      return { ...split, planned: null };
    })();
  if (store.getState().auth.user?.id === ownerId) {
    store.dispatch(rememberDraftSummary({ ownerId, storyId, summary: chapterMetadata(result.draft) }));
  }
  return result;
}

export async function loadChapterDraft(storyId: string): Promise<StudioChapter[] | null> {
  const snapshot = await getDocs(chapterCollection(storyId, 'draftChapters'));
  if (!snapshot.docs.some(item => item.id === '_meta')) return null;
  return snapshot.docs.filter(item => item.id !== '_meta')
    .map(item => ({ id: item.data().sourceId || item.id, ...item.data() } as StudioChapter & { order: number }))
    .sort((first, second) => first.order - second.order)
    .map(({ id, title, content }) => ({ id, title, content }));
}

export async function loadDraftSummaries(ownerId: string, storyIds: string[]) {
  if (store.getState().auth.user?.id !== ownerId) return;
  const entries = await Promise.all(storyIds.map(async storyId => {
    const snapshot = await getDoc(doc(chapterCollection(storyId, 'draftChapters'), '_meta'));
    return [storyId, snapshot.exists() ? snapshot.data() as DraftSummary : null] as const;
  }));
  if (store.getState().auth.user?.id !== ownerId) return;
  store.dispatch(replaceDraftSummaries({ ownerId,
    summaries: Object.fromEntries(entries.filter((entry): entry is readonly [string, DraftSummary] => !!entry[1])),
  }));
}
