import type { StudioChapter } from '../utils/chapterContent';
import { persistChapterDraft } from './chapterDraftStorage';
import { publishChapterDraft } from './chapterPublication';
import { queueChapterWrite } from './chapterWriteQueue';

/** Otomatik kayıt; planlı bölüm taslağa değil `scheduledChapters`'a gider (persistChapterDraft). */
export function saveDraft(storyId: string, chapters: StudioChapter[]): Promise<void> {
  return queueChapterWrite(storyId, async () => { await persistChapterDraft(storyId, chapters); });
}

export function publishDraft(storyId: string, chapters: StudioChapter[]) {
  return queueChapterWrite(storyId, () => publishChapterDraft(storyId, chapters));
}
