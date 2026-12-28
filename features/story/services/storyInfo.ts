import { isBlockedTitle } from '@/features/moderation/utils/blockedTitle';
import i18n from '@/i18n';
import { storyActions } from '@/store/storyStore';
import type { Story, StoryCategory } from '@/types';
import { defaultChapterTitle } from '../utils/chapterContent';
import { resolveCoverUrl } from './coverImage';

export type StoryInfoDraft = {
  title: string;
  category: StoryCategory;
  description: string;
  coverImage: string | null;
  isCompleted: boolean;
  targetAudience?: 'all' | 'teen' | 'adult';
  tags?: string[];
  language?: string;
  contentWarnings?: string[];
};

type SaveParams = { storyId?: string; authorId: string; draft: StoryInfoDraft };
type SaveResult = { success: boolean; error?: string; createdStoryId?: string };

const NEW_STORY_DEFAULTS = {
  content: '',
  tags: [] as string[],
  isPublished: false,
  chaptersCount: 1,
  readingTime: 1,
  isPremium: false,
  isBook: false,
  targetAudience: 'all' as const,
};

/** Yeni hikâye oluşturur ya da mevcut bilgileri günceller. */
export async function saveStoryInfo({ storyId, authorId, draft }: SaveParams): Promise<SaveResult> {
  const title = draft.title.trim();
  const description = draft.description.trim();
  // Ad ve açıklama ana sayfada herkese görünür; hikâyenin metnine karışılmaz.
  if (isBlockedTitle(title) || isBlockedTitle(description)) return { success: false, error: i18n.t('studio.titleProfanity') };

  if (storyId) {
    const { getFirestore, getDoc, doc } = await import('@react-native-firebase/firestore');
    const before = await getDoc(doc(getFirestore(), 'stories', storyId));
    const wasCompleted = before.exists() ? before.data()?.isCompleted === true : false;
    const coverImage = await resolveCoverUrl(draft.coverImage);
    const result = await storyActions.updateStory(storyId, {
      title,
      description,
      category: draft.category,
      isCompleted: draft.isCompleted,
      targetAudience: draft.targetAudience ?? 'all',
      tags: Array.isArray(draft.tags) ? draft.tags.filter((t: string) => t.trim().length > 0) : [],
      language: draft.language || undefined,
      contentWarnings: Array.isArray(draft.contentWarnings) ? draft.contentWarnings.filter((w: string) => w.trim().length > 0) : [],
      ...(coverImage ? { coverImage } : {}),
    });
    if (result.success && !wasCompleted && draft.isCompleted === true) {
      const { challengeActions } = await import('@/features/challenges/services/challengeProgress');
      void challengeActions.trackAction(authorId, 'storiesCompletedByAuthor').catch(() => {});
    }
    return { success: result.success, error: result.error };
  }

  const created = await storyActions.createStory({
    ...NEW_STORY_DEFAULTS,
    title,
    description,
    category: draft.category,
    isCompleted: draft.isCompleted,
    targetAudience: draft.targetAudience ?? 'all',
    tags: Array.isArray(draft.tags) ? draft.tags.filter((t: string) => t.trim().length > 0) : [],
    language: draft.language || undefined,
    contentWarnings: Array.isArray(draft.contentWarnings) ? draft.contentWarnings.filter((w: string) => w.trim().length > 0) : [],
    chapterTitles: [defaultChapterTitle(1)],
    authorId,
  } as Partial<Story> as Story);
  if (!created.success || !created.storyId) return { success: false, error: created.error };

  if (draft.isCompleted === true) {
    const { challengeActions } = await import('@/features/challenges/services/challengeProgress');
    void challengeActions.trackAction(authorId, 'storiesCompletedByAuthor').catch(() => {});
  }

  // Kapak yüklemesi hikâye kaydını bekletmez; başarısızsa hikâye yine de durur.
  const coverImage = await resolveCoverUrl(draft.coverImage);
  if (coverImage) await storyActions.updateStory(created.storyId, { coverImage });
  return { success: true, createdStoryId: created.storyId };
}
