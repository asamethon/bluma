import { parseChapterExtras, parseCommentStats, readNextChapter } from '@/features/story/utils/chapterExtras';
import { paragraphKeys } from '@/features/story/utils/paragraphKey';
import { buildReaderDemo } from '@/features/story/utils/readerDemo';

const stamp = (ms: number) => ({ toMillis: () => ms });

describe('parseChapterExtras', () => {
  it('geçerli dokümanı okur', () => {
    const extras = parseChapterExtras({
      song: {
        provider: 'itunes', trackId: 847718927, title: 'Gymnopédie No. 1', artist: 'Erik Satie',
        artworkUrl: 'https://example.com/a.jpg', durationMs: 190000, appleMusicUrl: 'https://music.apple.com/x',
        storefront: 'TR',
      },
      mood: 'rain',
      hasPoll: true,
      premiere: { startsAt: stamp(1_800_000_000_000) },
    });
    expect(extras).toEqual({
      song: expect.objectContaining({ trackId: 847718927, storefront: 'tr', durationMs: 190000 }),
      mood: 'rain',
      hasPoll: true,
      premiereStartsAt: 1_800_000_000_000,
    });
  });

  it('bozuk alanları yok sayar, belge yoksa boş ek döner', () => {
    expect(parseChapterExtras(undefined)).toEqual({ song: null, mood: null, hasPoll: false, premiereStartsAt: null });
    const extras = parseChapterExtras({
      song: { provider: 'spotify', trackId: 1, title: 'a', artist: 'b', artworkUrl: 'c' },
      mood: 'storm',
      hasPoll: 'true',
      premiere: { startsAt: null },
    });
    expect(extras).toEqual({ song: null, mood: null, hasPoll: false, premiereStartsAt: null });
    expect(parseChapterExtras({ song: { provider: 'itunes', trackId: -4, title: 'a', artist: 'b', artworkUrl: 'c' } }).song)
      .toBeNull();
  });
});

describe('readNextChapter', () => {
  it('geçerli planı okur', () => {
    expect(readNextChapter({ chapterId: 'c9', number: 12, title: 'Son', publishAt: stamp(5000), premiere: true }))
      .toEqual({ chapterId: 'c9', number: 12, title: 'Son', publishAt: 5000, premiere: true });
  });

  it('eksik ya da bozuksa null', () => {
    expect(readNextChapter(null)).toBeNull();
    expect(readNextChapter({ chapterId: 'c9', number: 0, publishAt: stamp(5000) })).toBeNull();
    expect(readNextChapter({ chapterId: 'c9', number: 3 })).toBeNull();
  });
});

describe('parseCommentStats', () => {
  it('pozitif sayıları ve metin çapalarını alır', () => {
    expect(parseCommentStats({
      likesCount: 4,
      commentsCount: 7,
      paragraphCounts: { a: 3, b: 0, c: -1, d: 'x' },
      paragraphAnchors: { a: 'a2', b: 5 },
    })).toEqual({ paragraphCounts: { a: 3 }, paragraphAnchors: { a: 'a2' }, commentsCount: 7 });
    expect(parseCommentStats(undefined)).toEqual({ paragraphCounts: {}, paragraphAnchors: {}, commentsCount: 0 });
  });
});

describe('buildReaderDemo', () => {
  it('yorumlanabilir paragraflara sahte sayaç dağıtır, medyayı atlar', () => {
    const paragraphs = ['Bir', '[[img:https://example.com/a.webp]]', 'İki üç', 'Dört', 'Beş', 'Altı', 'Yedi sekiz'];
    const demo = buildReaderDemo({ paragraphs, chapterNumber: 4, now: 0 });
    const keys = paragraphKeys(paragraphs).filter(Boolean);
    expect(demo.stats.paragraphCounts).toEqual({ [keys[0]!]: 3, [keys[2]!]: 24, [keys[5]!]: 120 });
    expect(demo.nextChapter.number).toBe(5);
    expect(demo.nextChapter.publishAt).toBe(2 * 24 * 3_600_000);
    expect(demo.extras.song?.trackId).toBe(847718927);
    expect(demo.stats.commentsCount).toBe(3 + 24 + 120 + 5);
    expect(demo.extras.premiereStartsAt).toBe(-14 * 60_000);
  });

  it('kısa geri sayım: plan 2 dakika sonra (saniyeye yuvarlı)', () => {
    const demo = buildReaderDemo({ paragraphs: ['Bir'], chapterNumber: 1, now: 1_500, quickCountdown: true });
    expect(demo.nextChapter.publishAt).toBe(2_000 + 2 * 60_000);
  });

  it('kısa bölümde sayaçları baştan dağıtır; tek \\n ile yazılan bölüm tek paragraftır', () => {
    const short = buildReaderDemo({ paragraphs: ['Bir', 'İki'], chapterNumber: 1, now: 0 });
    expect(Object.values(short.stats.paragraphCounts)).toEqual([3, 24]);
    const single = buildReaderDemo({ paragraphs: ['Satır bir\nSatır iki\nSatır üç'], chapterNumber: 2, now: 0 });
    expect(Object.values(single.stats.paragraphCounts)).toEqual([3, 24, 120]);
    expect(single.stats.commentsCount).toBe(152);
  });
});
