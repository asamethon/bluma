import type { FeedItem, Post } from '@/features/feed/types';
import { parseSoundtrack, pickTopTheory } from '@/features/story/utils/storyPageSections';

describe('parseSoundtrack', () => {
  const song = (title: string) => ({ trackId: 1, title, artist: 'Kuzey Sesi', artworkUrl: 'https://a/1.jpg', durationMs: 1 });
  it('bölüm sırasıyla, bozuk satırı atlar', () => {
    const items = parseSoundtrack({ songs: [
      { chapterId: 'c11', number: 11, song: song('Gece Treni') },
      { chapterId: 'c7', number: 7, song: song('Fener') },
      { chapterId: 'x', number: 0, song: song('Sıfır') },
      { chapterId: 'y', number: 3, song: { title: '', artist: 'A' } },
      { chapterId: 'z', number: 2 },
    ] });
    expect(items.map(item => item.title)).toEqual(['Fener', 'Gece Treni']);
    expect(items[0]).toEqual({ chapterId: 'c7', number: 7, title: 'Fener', artist: 'Kuzey Sesi', artworkUrl: 'https://a/1.jpg' });
  });
  it('şekil bozuksa boş', () => {
    expect(parseSoundtrack(null)).toEqual([]);
    expect(parseSoundtrack({ songs: 'x' })).toEqual([]);
  });
});

describe('pickTopTheory', () => {
  const theory = (id: string, likes: number, chapterNumber: number | null, extra: Partial<Post> = {}): FeedItem => ({
    type: 'post',
    key: id,
    post: {
      id, theory: true, spoiler: false, authorLiked: false,
      author: { id: `u${id}`, username: null, displayName: 'Ece', profileImage: null },
      chapterLink: chapterNumber ? { chapterNumber, storyAuthorId: 'yazar' } : null,
      counts: { likes, replies: 0, reposts: 0, quotes: 0 },
      ...extra,
    } as Post,
  });
  it('en çok beğenilen, eşitlikte yazarın beğendiği', () => {
    const items = [theory('1', 3, 1), theory('2', 9, 2), theory('3', 9, 2, { authorLiked: true })];
    expect(pickTopTheory(items, 'okur', 5)?.id).toBe('3');
  });
  it('okurun varmadığı bölümün teorisi seçilmez (spoiler işareti olmasa da)', () => {
    const items = [theory('1', 2, 1), theory('2', 50, 4)];
    expect(pickTopTheory(items, 'okur', 2)?.id).toBe('1');
    expect(pickTopTheory(items, 'okur', undefined)).toBeNull();
  });
  it('yazar kendi hikâyesinde hepsini görür; teori olmayan sayılmaz', () => {
    const items = [theory('1', 2, 1), theory('2', 50, 4), theory('3', 99, null, { theory: false })];
    expect(pickTopTheory(items, 'yazar', 0)?.id).toBe('2');
  });
});
