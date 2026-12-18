import type { Comment } from '@/types';
import {
  EXCERPT_LIMIT,
  findParagraphTarget,
  countWithReplies,
  hiddenParagraphComment,
  livenessFrom,
  readerCommentCount,
  type ChapterText,
  paragraphChapterIds,
  paragraphExcerpt,
  threadComments,
} from '@/features/story/utils/paragraphComments';
import { chapterLines } from '@/features/story/utils/paragraphAnchors';

const comment = (id: string, extra: Partial<Comment> = {}): Comment => ({
  id,
  storyId: 's',
  userId: `u-${id}`,
  user: { id: `u-${id}`, email: '', displayName: id, authProvider: 'email' },
  content: id,
  likesCount: 0,
  createdAt: new Date(2026, 11, 1),
  ...extra,
});

describe('paragraphExcerpt', () => {
  it('biçim işaretlerini siler, boşluğu sıkıştırır', () => {
    expect(paragraphExcerpt('  _Nil_ biletini   *avucunda* sıktı. ')).toBe('Nil biletini avucunda sıktı.');
  });
  it('160 karakterde keser', () => {
    const excerpt = paragraphExcerpt('a'.repeat(400));
    expect(excerpt.length).toBe(EXCERPT_LIMIT);
    expect(excerpt.endsWith('…')).toBe(true);
  });
});

describe('findParagraphTarget', () => {
  it('çapanın satırını ve görsel paragraf numarasını bulur', () => {
    const paragraphs = ['Birinci satır burada.\nİkinci _satır_ burada.', 'Üçüncü paragraf.'];
    const markers = [new Map([[1, { anchor: 'abc', order: 1, count: 3 }]]), new Map()];
    expect(findParagraphTarget(paragraphs, markers, 'abc')).toEqual({
      anchor: 'abc', order: 1, excerpt: 'İkinci satır burada.', paragraph: 1, count: 3,
    });
    expect(findParagraphTarget(paragraphs, markers, 'yok')).toBeNull();
  });
});

describe('threadComments', () => {
  const list = [
    comment('a', { likesCount: 2, createdAt: new Date(2026, 11, 1) }),
    comment('b', { likesCount: 9, createdAt: new Date(2026, 11, 2) }),
    comment('r2', { parentId: 'a', createdAt: new Date(2026, 11, 5) }),
    comment('r1', { parentId: 'a', createdAt: new Date(2026, 11, 4) }),
    comment('orphan', { parentId: 'gone', createdAt: new Date(2026, 11, 3) }),
  ];
  it('ebeveyni olmayan yanıt (silme yarışının yetimi) gösterilmez', () => {
    expect(threadComments(list, 'popular').some(item => item.id === 'orphan')).toBe(false);
  });
  it('Popüler: beğeniye göre; yanıtlar ebeveynin altında eskiden yeniye', () => {
    const thread = threadComments(list, 'popular');
    expect(thread.map(item => item.id)).toEqual(['b', 'a']);
    expect(thread[1].replies?.map(item => item.id)).toEqual(['r1', 'r2']);
  });
  it('Yeni: tarihe göre; henüz sunucu saati olmayan en üstte', () => {
    const thread = threadComments([...list, comment('pending', { createdAt: null as unknown as Date })], 'recent');
    expect(thread.map(item => item.id)).toEqual(['pending', 'b', 'a']);
  });
  it('eski derin zincir kökün altında tek seviyeye düzleşir', () => {
    const deep = [...list, comment('r1a', { parentId: 'r1', createdAt: new Date(2026, 11, 6) }),
      comment('r1b', { parentId: 'r1a', createdAt: new Date(2026, 11, 7) })];
    const a = threadComments(deep, 'popular').find(item => item.id === 'a');
    expect(a?.replies?.map(item => item.id)).toEqual(['r1', 'r2', 'r1a', 'r1b']);
    expect(a?.replies?.every(item => !item.replies?.length)).toBe(true);
  });
});

describe('hiddenParagraphComment', () => {
  const paragraph = comment('p', { paragraphKey: 'k1', chapterId: 'c1' });
  it('düz bölüm yorumu her zaman görünür', () => {
    expect(hiddenParagraphComment(comment('x'), null)).toBe(false);
  });
  it('satırı yerinde duran gizli, kaybolan görünür', () => {
    expect(hiddenParagraphComment(paragraph, new Map([['c1', { index: 0, anchors: new Set(['k1']) }]]))).toBe(true);
    expect(hiddenParagraphComment(paragraph, new Map([['c1', { index: 0, anchors: new Set(['k2']) }]]))).toBe(false);
  });
  it('bölüm hikâyeden kalkmışsa görünür', () => {
    expect(hiddenParagraphComment(paragraph, new Map([['c1', 'lost']]))).toBe(false);
  });
  it('metin yüklenmediyse ya da okunamadıysa gizli (hangi yoldan gelinirse)', () => {
    expect(hiddenParagraphComment(paragraph, null)).toBe(true);
    expect(hiddenParagraphComment(paragraph, new Map())).toBe(true);
    expect(hiddenParagraphComment(paragraph, new Map([['c1', 'unknown']]))).toBe(true);
  });
});

describe('paragraphChapterIds / countWithReplies', () => {
  it('yalnız paragraf yorumlarının bölümleri, tekil ve sıralı', () => {
    expect(paragraphChapterIds([
      comment('a', { paragraphKey: 'k', chapterId: 'c2' }),
      comment('b', { chapterId: 'c3' }),
      comment('c', { paragraphKey: 'k', chapterId: 'c1' }),
      comment('d', { paragraphKey: 'k', chapterId: 'c2' }),
    ])).toEqual(['c1', 'c2']);
  });
  it('yanıtlar sayıya girer', () => {
    expect(countWithReplies([comment('a', { replies: [comment('r1'), comment('r2')] }), comment('b')])).toBe(4);
  });
});

describe('livenessFrom', () => {
  const lines = chapterLines(['Uzun bir satır burada duruyor ve yerinden hiç oynamıyor.']).flat();
  const key = lines[0].key!;
  const text = { index: 3, lines, anchors: {}, counts: {} };
  it('önbellekteki sayaçta olmayan yeni çapa listedeki yorumdan sayılır', () => {
    const live = livenessFrom(new Map([['c1', text]]), [comment('p', { paragraphKey: key, chapterId: 'c1' })]);
    expect(live.get('c1')).toEqual({ index: 3, anchors: new Set([key]) });
  });
  it('satırda karşılığı olmayan çapa yerinde sayılmaz; lost/unknown aynen geçer', () => {
    const live = livenessFrom(new Map<string, ChapterText>([['c1', text], ['c2', 'lost'], ['c3', 'unknown']]),
      [comment('p', { paragraphKey: 'ffffffffffffffff', chapterId: 'c1' })]);
    expect(live.get('c1')).toEqual({ index: 3, anchors: new Set() });
    expect(live.get('c2')).toBe('lost');
    expect(live.get('c3')).toBe('unknown');
  });
});

describe('readerCommentCount', () => {
  it('bütün yorumlar − paragraf yorumları + bu bölümde satırı kaybolanlar', () => {
    const markers = [new Map([[0, { count: 4 }]])];
    expect(readerCommentCount(13, 7, { a: 4, gone: 1 }, markers)).toBe(7);
  });
  it('eski hikâyede paragraf sayacı yoksa düz sayaç', () => {
    expect(readerCommentCount(8, undefined, undefined, null)).toBe(8);
  });
  it('sayaç kayması negatife düşürmez', () => {
    expect(readerCommentCount(1, 5, {}, null)).toBe(0);
  });
});
