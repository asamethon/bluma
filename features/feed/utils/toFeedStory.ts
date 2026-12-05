/** Uygulamanın hikâye modeli → Akış kartının hikâye özeti (oluşturma ekranında önizleme için). */
import type { Story } from '@/types';
import type { FeedStory } from '../types';

export const toFeedStory = (story: Story): FeedStory => ({
  id: story.id,
  title: story.title,
  coverImage: story.coverImage ?? null,
  category: story.category ?? null,
  chaptersCount: story.chaptersCount ?? 0,
  viewsCount: story.viewsCount ?? 0,
  readingTime: story.readingTime ?? 0,
  isCompleted: !!story.isCompleted,
  isAdult: story.targetAudience === 'adult',
  author: {
    id: story.authorId,
    username: story.author?.username ?? null,
    displayName: story.author?.displayName ?? '',
    profileImage: story.author?.profileImage ?? null,
  },
});
