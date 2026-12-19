import { prefetchCoverKey } from '@/features/bootstrap/utils/prefetchCovers';
import type { HomeFeed } from '@/features/home/services/homeSections';
import { keepOrder, keepShelfOrder } from '@/features/home/services/shelfOrder';
import type { Story } from '@/types';

const s = (id: string, extra: Partial<Story> = {}) => ({ id, ...extra }) as Story;
const shelf = (rowKey: string, ids: string[]) => ({
  key: 'popular_now' as const, rowKey, layout: 'shelf' as const, size: ids.length, stories: ids.map(id => s(id)),
});
const ids = (feed: HomeFeed, row: string) => {
  const section = feed.sections.find(item => item.rowKey === row);
  return section && 'stories' in section ? section.stories.map(story => story.id) : null;
};

describe('ana sayfa rafları açılışta karışmaz', () => {
  it('raftaki hikâyeler yerinde kalır, yeniler sona eklenir, düşenler çıkar', () => {
    expect(keepOrder([s('a'), s('b'), s('c')], [s('c'), s('x'), s('a')]).map(story => story.id)).toEqual(['a', 'c', 'x']);
  });

  it('sıra zaten aynıysa yeni dizi üretilmez', () => {
    const next = [s('a'), s('b')];
    expect(keepOrder([s('a'), s('b')], next)).toBe(next);
    expect(keepOrder([], next)).toBe(next);
  });

  it('üyelik yeni sonuçtan gelir, güncel nesne kullanılır', () => {
    const fresh = s('a', { likesCount: 9 });
    expect(keepOrder([s('a', { likesCount: 1 })], [fresh])[0]).toBe(fresh);
  });

  it('bölümler satır kimliğiyle eşlenir; ilk sonuç ve yeni raf olduğu gibi kalır', () => {
    const first: HomeFeed = { sections: [shelf('popular_now', ['a', 'b', 'c'])], rest: [s('r1'), s('r2')] };
    expect(keepShelfOrder(null, first)).toBe(first);
    const next: HomeFeed = {
      sections: [shelf('new', ['n1']), shelf('popular_now', ['d', 'b', 'a'])],
      rest: [s('r3'), s('r2')],
    };
    const stable = keepShelfOrder(first, next);
    expect(ids(stable, 'popular_now')).toEqual(['a', 'b', 'd']);
    expect(ids(stable, 'new')).toEqual(['n1']);
    expect(stable.rest.map(story => story.id)).toEqual(['r2', 'r3']);
  });

  it('kök yalnız kapak adreslerine abone: tekrarsız, kaldığın yer önce', () => {
    const key = prefetchCoverKey([s('a', { coverImage: 'u1' }), s('b', { coverImage: 'u2' }), s('c')], [{ story: s('z', { coverImage: 'u2' }) }]);
    expect(key).toBe('u2\nu1');
    expect(prefetchCoverKey([], [])).toBe('');
  });
});
