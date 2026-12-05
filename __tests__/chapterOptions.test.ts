import { chapterOptions, linkableStories } from '@/features/feed/utils/chapterOptions';
import type { Story } from '@/types';

const story = (over: Partial<Story>) => ({ id: 's', title: 'Son Tren', chaptersCount: 3, ...over }) as Story;

describe('chapterOptions', () => {
  it('okunmamış bölümleri kilitler, boş başlığı null yapar', () => {
    const s = story({ chapterIds: ['a', 'b', 'c'], chapterTitles: ['Bilet', ' ', 'Fener'] });
    expect(chapterOptions({ story: s, reached: 2, own: false })).toEqual([
      { id: 'a', number: 1, title: 'Bilet', locked: false },
      { id: 'b', number: 2, title: null, locked: false },
      { id: 'c', number: 3, title: 'Fener', locked: true },
    ]);
  });
});

describe('linkableStories', () => {
  it('okunanı önce alır, tekrarı, gizliyi, +18i ve kimliksizi eler', () => {
    const reading = story({ id: 'r', chapterIds: ['a', 'b'] });
    const own = story({ id: 'o', chapterIds: ['x'] });
    const result = linkableStories(
      [{ story: reading, chapterIndex: 0 }, { story: story({ id: 'old' }), chapterIndex: 0 }],
      [reading, own, story({ id: 'h', isHidden: true, chapterIds: ['y'] }), story({ id: 'a', targetAudience: 'adult', chapterIds: ['z'] } as Partial<Story>)],
    );
    expect(result.map(entry => [entry.story.id, entry.reached])).toEqual([['r', 1], ['o', 1]]);
  });
});
