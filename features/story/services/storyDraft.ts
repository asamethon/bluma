import { storyActions } from '@/store/storyStore';
import { defaultChapterTitle, splitChapters, type StudioChapter } from '../utils/chapterContent';
import { insertChapter, mergeScheduled } from '../utils/scheduledDraft';
import { loadChapterDraft } from './chapterDraftStorage';
import { waitForChapterWrites } from './chapterWriteQueue';
import { readScheduledChapter } from './scheduledChapterReads';

export const newChapter = (order: number): StudioChapter => ({
  id: `${Date.now()}`,
  title: defaultChapterTitle(order),
  content: '',
});

/** Editörü açarken hikâyeyi ve bölümlerini (taslak + planlı) hazırlar; yoksa null döner. */
export async function openStory(storyId: string, chapterParam?: string) {
  await waitForChapterWrites(storyId);
  const story = await storyActions.getStoryById(storyId);
  if (!story) return null;

  const [published, draft, scheduled] = await Promise.all([
    story.chaptersInSubcollection
      ? storyActions.loadAllChapters(storyId, story)
      : Promise.resolve(splitChapters(story.content, story.chapterTitles)),
    loadChapterDraft(storyId),
    readScheduledChapter(storyId),
  ]);
  // Planlı bölüm taslakta durmaz; editör listesinin sonuna, durum bilgisiyle eklenir.
  const loaded = mergeScheduled(draft ?? published, scheduled);
  const stored = loaded.length > 0 ? loaded : [newChapter(1)];
  const opened = {
    story,
    category: story.category || 'other',
    isPublished: !!story.isPublished,
    publishedChapters: story.isPublished ? published : [],
  };

  if (chapterParam === 'new') {
    const added = insertChapter(stored, newChapter(stored.length + 1));
    return { ...opened, chapters: added.chapters, index: added.index };
  }
  const wanted = parseInt(chapterParam || '0', 10) || 0;
  return { ...opened, chapters: stored, index: Math.max(0, Math.min(stored.length - 1, wanted)) };
}
