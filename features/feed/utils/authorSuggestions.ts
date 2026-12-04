/**
 * Boş Takip'teki "Sana uygun yazarlar": hikâye havuzundan (zevke göre sıralı,
 * sonra popüler) yazar çıkarır. Saf: sıralı hikâyeler ve dışlananlar arayandan.
 * Ek okuma yok; hikâye sayısı yazar dokümanında yoksa havuzdakiler sayılır.
 */
import type { Story, StoryCategory, User } from '@/types';

export type AuthorSuggestion = {
  user: Pick<User, 'id' | 'displayName' | 'username' | 'profileImage'>;
  /** Yazarın havuzdaki en üst sıradaki hikâyesinin türü. */
  category: StoryCategory;
  storiesCount: number;
  /** Havuzdaki hikâyelerinin okunma toplamı. */
  readers: number;
};

export function pickAuthors(
  ranked: Story[],
  options: { exclude: ReadonlySet<string>; ownId?: string; limit?: number },
): AuthorSuggestion[] {
  const byAuthor = new Map<string, AuthorSuggestion & { inPool: number }>();
  for (const story of ranked) {
    const id = story.authorId;
    if (!id || id === options.ownId || options.exclude.has(id)) continue;
    const entry = byAuthor.get(id);
    if (entry) {
      entry.inPool += 1;
      entry.readers += story.viewsCount || 0;
      continue;
    }
    byAuthor.set(id, {
      user: {
        id,
        displayName: story.author?.displayName || story.author?.username || '',
        username: story.author?.username,
        profileImage: story.author?.profileImage,
      },
      category: story.category,
      storiesCount: story.author?.storiesCount ?? 0,
      readers: story.viewsCount || 0,
      inPool: 1,
    });
  }
  return [...byAuthor.values()]
    .slice(0, options.limit ?? 4)
    .map(({ inPool, ...entry }) => ({ ...entry, storiesCount: Math.max(entry.storiesCount, inPool) }));
}
