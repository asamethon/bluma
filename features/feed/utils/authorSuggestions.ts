/**
 * Boş Takip'teki "Sana uygun yazarlar": hikâye havuzundan (zevke göre sıralı,
 * sonra popüler) yazar çıkarır. Saf: sıralı hikâyeler ve dışlananlar arayandan.
 * Sayılar yalnız yazar dokümanındaki sayaçlardan gelir; tahmin edilmez.
 * Sayaç yoksa alan null olur ve satırda gösterilmez.
 */
import type { Story, StoryCategory, User } from '@/types';

export type AuthorSuggestion = {
  user: Pick<User, 'id' | 'displayName' | 'username' | 'profileImage'>;
  /** Yazarın havuzdaki en üst sıradaki hikâyesinin türü. */
  category: StoryCategory;
  storiesCount: number | null;
  followersCount: number | null;
};

const counter = (value: unknown) => (typeof value === 'number' && value > 0 ? value : null);

export function pickAuthors(
  ranked: Story[],
  options: { exclude: ReadonlySet<string>; ownId?: string; limit?: number },
): AuthorSuggestion[] {
  const byAuthor = new Map<string, AuthorSuggestion>();
  for (const story of ranked) {
    const id = story.authorId;
    if (!id || id === options.ownId || options.exclude.has(id) || byAuthor.has(id)) continue;
    byAuthor.set(id, {
      user: {
        id,
        displayName: story.author?.displayName || story.author?.username || '',
        username: story.author?.username,
        profileImage: story.author?.profileImage,
      },
      category: story.category,
      storiesCount: counter(story.author?.storiesCount),
      followersCount: counter(story.author?.followersCount),
    });
  }
  return [...byAuthor.values()].slice(0, options.limit ?? 4);
}
