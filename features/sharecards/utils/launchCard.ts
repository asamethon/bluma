import type { Story } from '@/types';
import type { CardSpec } from '../types';

/** Tanıtımın ilk satırı (kartta tek satır; uzunsa iki satırda kesilir). */
export const firstLine = (text?: string) => (text ?? '').split(/\n+/).map(line => line.trim()).find(Boolean) ?? '';

/** Yayınlanmış hikâyeden lansman kartı. */
export function launchCardSpec(story: Story, fallbackAuthor: string): CardSpec {
  return {
    kind: 'launch',
    story: { id: story.id, title: story.title, coverImage: story.coverImage },
    category: story.category,
    author: story.author?.displayName || (story.author?.username ? `@${story.author.username}` : fallbackAuthor),
    tagline: firstLine(story.description) || undefined,
    chapters: story.chaptersCount || undefined,
  };
}
