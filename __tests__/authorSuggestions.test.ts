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
    expect(out[0]).toMatchObject({ category: 'mystery', storiesCount: 2, readers: 200 });
  });

  it('kendini ve takip ettiklerini çıkarır, sınırı uygular', () => {
    const ranked = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => story(id, id));
    const out = pickAuthors(ranked, { exclude: new Set(['b']), ownId: 'a', limit: 3 });
    expect(out.map(a => a.user.id)).toEqual(['c', 'd', 'e']);
  });

  it('yazar dokümanındaki hikâye sayısı havuzdan büyükse onu kullanır', () => {
    const out = pickAuthors(
      [story('1', 'zeynep', { author: { id: 'zeynep', displayName: 'Zeynep', storiesCount: 3 } as Story['author'] })],
      { exclude: new Set() },
    );
    expect(out[0].storiesCount).toBe(3);
  });
});
