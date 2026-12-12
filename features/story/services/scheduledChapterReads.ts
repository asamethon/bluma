import { store } from '@/store';
import { setScheduledChapter, type ScheduledSummary } from '@/store/slices/authorScheduleSlice';
import type { ScheduledChapterInfo } from '@/types';
import { logger } from '@/utils/logger';
import { doc, getDocs, onSnapshot, type QuerySnapshot } from '@react-native-firebase/firestore';
import { parseScheduledChapter } from '../utils/scheduledDraft';
import { refreshAuthorStory } from './authorStoryRefresh';
import { chapterCollection } from './chapterWrites';

/**
 * `stories/{storyId}/scheduledChapters` (yalnız yazar; hikâye başına tek
 * doküman). Okuma, store'a künye yazımı ve Stüdyo için canlı dinleyici.
 */

export const scheduledRef = (storyId: string, chapterId: string) =>
  doc(chapterCollection(storyId, 'scheduledChapters'), chapterId);

function summaryOf(info: ScheduledChapterInfo): ScheduledSummary {
  return { chapterId: info.chapterId, title: info.title, wordCount: info.wordCount,
    publishAt: info.publishAt, premiere: info.premiere };
}

export function rememberScheduled(storyId: string, info: ScheduledChapterInfo | null) {
  store.dispatch(setScheduledChapter({ storyId, chapter: info ? summaryOf(info) : null }));
}

function firstScheduled(snapshot: QuerySnapshot): ScheduledChapterInfo | null {
  for (const item of snapshot.docs) {
    const parsed = parseScheduledChapter(item.id, item.data());
    if (parsed) return parsed;
  }
  return null;
}

/** Hikâyenin planlı bölümü (yoksa null). Store'daki künye de tazelenir. */
export async function readScheduledChapter(storyId: string): Promise<ScheduledChapterInfo | null> {
  const info = firstScheduled(await getDocs(chapterCollection(storyId, 'scheduledChapters')));
  rememberScheduled(storyId, info);
  return info;
}

/**
 * Künye sunucu tarafında kapandıysa (yayınlandı / yayınlanamadı) Stüdyo kartı
 * da tazelenir. İstemcinin kendi iptal ve "Şimdi yayınla"sı künyeyi önceden
 * boşalttığı için burada ikinci okuma yapılmaz.
 */
function onScheduledSnapshot(storyId: string, snapshot: QuerySnapshot) {
  const before = store.getState().authorSchedule.byStory[storyId];
  const next = firstScheduled(snapshot);
  rememberScheduled(storyId, next);
  if (before && !next && !snapshot.metadata.hasPendingWrites) void refreshAuthorStory(storyId);
}

const listeners = new Map<string, { count: number; stop: () => void }>();

/**
 * Planlı bölümün canlı künyesi (sunucu yayınlayınca doküman silinir, künye
 * `null` olur). Aynı hikâyeye ikinci abone yeni dinleyici açmaz; son abone
 * ayrılınca kapanır.
 */
export function watchScheduledChapter(storyId: string): () => void {
  const existing = listeners.get(storyId);
  if (existing) existing.count += 1;
  else {
    const stop = onSnapshot(chapterCollection(storyId, 'scheduledChapters'),
      snapshot => onScheduledSnapshot(storyId, snapshot),
      error => logger.debug('Scheduled chapter listener stopped:', error));
    listeners.set(storyId, { count: 1, stop });
  }
  return () => {
    const entry = listeners.get(storyId);
    if (!entry) return;
    entry.count -= 1;
    if (entry.count > 0) return;
    entry.stop();
    listeners.delete(storyId);
  };
}
