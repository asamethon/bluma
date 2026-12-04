import type { Story } from '@/types';
import { pickAuthors } from '@/features/feed/utils/authorSuggestions';

const story = (id: string, authorId: string, extra: Partial<Story> = {}) => ({
  id,
  authorId,
  category: 'mystery',
  viewsCount: 100,
  author: { id: authorId, displayName: authorId.toUpperCase(), username: authorId },
  ...extra,
}) as Story;

describe('pickAuthors', () => {
  it('sırayı korur, yazar başına bir satır, türü ilk hikâyeden alır', () => {
    const out = pickAuthors(
      [story('1', 'mert'), story('2', 'defne', { category: 'drama' }), story('3', 'mert', { category: 'horror' })],
      { exclude: new Set() },
    );
    expect(out.map(a => a.user.id)).toEqual(['mert', 'defne']);
    expect(out[0]).toMatchObject({ category: 'mystery', storiesCount: null, followersCount: null });
  });

  it('kendini ve takip ettiklerini çıkarır, sınırı uygular', () => {
    const ranked = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => story(id, id));
    const out = pickAuthors(ranked, { exclude: new Set(['b']), ownId: 'a', limit: 3 });
    expect(out.map(a => a.user.id)).toEqual(['c', 'd', 'e']);
  });

  it('sayılar yalnız yazar dokümanından; havuzdan tahmin yok', () => {
    const author = { id: 'zeynep', displayName: 'Zeynep', storiesCount: 3, followersCount: 120 } as Story['author'];
    const out = pickAuthors([story('1', 'zeynep', { author }), story('2', 'zeynep', { author })], { exclude: new Set() });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ storiesCount: 3, followersCount: 120 });
  });
});
