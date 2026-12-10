import {
  countsDiffer, isChapterComment, isParagraphComment, paragraphTotals, reconcileParagraphsOnly, reconcileStoryParagraphs,
} from '../server/push-worker/paragraphCounters';

const comment = (chapterId?: string, paragraphKey?: string) => ({ chapterId, paragraphKey, content: 'x' });

/** Firestore referanslarının yalnız kullanılan kısmı. */
function fakeStory(stats: Record<string, Record<string, number> | undefined>, comments: Record<string, number> = {}) {
  const writes: { path: string; data: unknown; how: string }[] = [];
  const ref = (path: string) => ({
    path,
    update: async (data: unknown) => { writes.push({ path, data, how: 'update' }); },
    set: async (data: unknown) => { writes.push({ path, data, how: 'set' }); },
  });
  const storyRef = {
    ...ref('stories/s'),
    collection: () => ({
      get: async () => ({
        docs: Object.entries(stats).map(([id, counts]) => ({
          id, ref: ref(`stories/s/chapterStats/${id}`), data: () => ({ paragraphCounts: counts, paragraphAnchors: { a: 'z' }, commentsCount: comments[id] }),
        })),
      }),
      doc: (id: string) => ref(`stories/s/chapterStats/${id}`),
    }),
  };
  return { storyRef, writes };
}

describe('paragraf sayaç mutabakatı', () => {
  it('yalnız chapterId + paragraphKey taşıyan yorum (yanıt dahil) sayılır', () => {
    expect(isParagraphComment(comment('c1', 'k'))).toBe(true);
    expect(isParagraphComment(comment('c1'))).toBe(false);
    expect(isParagraphComment(comment(undefined, 'k'))).toBe(false);
    const { total, chapters } = paragraphTotals([comment('c1', 'a'), comment('c1', 'a'), comment('c2', 'b'), comment('c1')]);
    expect(total).toBe(3);
    expect(chapters.get('c1')).toEqual({ a: 2 });
    expect(chapters.get('c2')).toEqual({ b: 1 });
  });

  it('bölüm yorumu: chapterId taşıyan her yorum (paragraf yorumu dahil) bölüm sayısına girer', () => {
    expect(isChapterComment(comment('c1'))).toBe(true);
    expect(isChapterComment(comment(''))).toBe(false);
    expect(isChapterComment(comment(undefined, 'k'))).toBe(false);
    const { chapterComments } = paragraphTotals([comment('c1', 'a'), comment('c1'), comment('c2'), comment()]);
    expect([...chapterComments]).toEqual([['c1', 2], ['c2', 1]]);
  });

  it('0 değerli anahtarı fark saymaz', () => {
    expect(countsDiffer({ a: 2, b: 0 }, { a: 2 })).toBe(false);
    expect(countsDiffer({ a: 2 }, { a: 1 })).toBe(true);
    expect(countsDiffer(undefined, {})).toBe(false);
    expect(countsDiffer({ a: 1 }, {})).toBe(true);
  });

  it('kayan sayaçları düzeltir, eksik istatistik dokümanını kurar, kuru koşuda yazmaz', async () => {
    const comments = [comment('c1', 'a'), comment('c1', 'a'), comment('c2', 'b')];
    const dry = fakeStory({ c1: { a: 3, gone: 1 } });
    const lines: string[] = [];
    const fixedDry = await reconcileStoryParagraphs({
      storyRef: dry.storyRef, storyData: { paragraphCommentsCount: 5 }, comments, dryRun: true, log: (line: string) => lines.push(line),
    });
    expect(fixedDry).toBe(5);
    expect(dry.writes).toEqual([]);
    expect(lines).toEqual([
      '[paragraf] stories/s.paragraphCommentsCount: 5 → 3',
      '[paragraf] stories/s/chapterStats/c1.paragraphCounts: {"a":3,"gone":1} → {"a":2}',
      '[bölüm] stories/s/chapterStats/c1.commentsCount: 0 → 2',
      '[bölüm] stories/s/chapterStats/c2: (yok) → commentsCount 1, paragraphCounts {"b":1}',
    ]);

    const real = fakeStory({ c1: { a: 3, gone: 1 } });
    await reconcileStoryParagraphs({
      storyRef: real.storyRef, storyData: {}, comments, dryRun: false, log: () => undefined,
    });
    expect(real.writes).toEqual([
      { path: 'stories/s', data: { paragraphCommentsCount: 3 }, how: 'update' },
      { path: 'stories/s/chapterStats/c1', data: { paragraphCounts: { a: 2 }, commentsCount: 2 }, how: 'update' },
      { path: 'stories/s/chapterStats/c2', data: { commentsCount: 1, paragraphCounts: { b: 1 } }, how: 'set' },
    ]);
  });

  it('düz bölüm yorumlarında yalnız commentsCount yazılır; sıfıra inen sayı da düzeltilir', async () => {
    const story = fakeStory({ c1: undefined, c3: undefined }, { c1: 1, c3: 4 });
    const lines: string[] = [];
    const fixed = await reconcileStoryParagraphs({
      storyRef: story.storyRef, storyData: {}, comments: [comment('c1'), comment('c1'), comment('c2')],
      dryRun: false, log: (line: string) => lines.push(line),
    });
    expect(fixed).toBe(3);
    expect(story.writes).toEqual([
      { path: 'stories/s/chapterStats/c1', data: { commentsCount: 2 }, how: 'update' },
      { path: 'stories/s/chapterStats/c3', data: { commentsCount: 0 }, how: 'update' },
      { path: 'stories/s/chapterStats/c2', data: { commentsCount: 1 }, how: 'set' },
    ]);
    expect(lines[2]).toBe('[bölüm] stories/s/chapterStats/c2: (yok) → commentsCount 1');
  });

  it('doğru sayaçlara dokunmaz', async () => {
    const story = fakeStory({ c1: { a: 1 } }, { c1: 1 });
    const fixed = await reconcileStoryParagraphs({
      storyRef: story.storyRef, storyData: { paragraphCommentsCount: 1 }, comments: [comment('c1', 'a')], dryRun: false, log: () => undefined,
    });
    expect(fixed).toBe(0);
    expect(story.writes).toEqual([]);
  });
});

describe('gecelik kip (--paragraph-only)', () => {
  it('yorumu olan hikâyeleri tarar, yalnız bölüm kimlikli yorumları okur', async () => {
    const queries: string[] = [];
    const writes: { path: string; data: unknown }[] = [];
    const ref = (path: string) => ({ path, update: async (data: unknown) => { writes.push({ path, data }); } });
    const statDoc = (story: string, id: string, data: Record<string, unknown>) => ({
      id, ref: { ...ref(`stories/${story}/chapterStats/${id}`), parent: { parent: { id: story } } }, data: () => data,
    });
    const comments: Record<string, object[]> = { s1: [comment('c1'), comment('c1', 'a')], s2: [] };
    const db = {
      collection: (name: string) => ({
        where: (field: string) => ({
          get: async () => {
            queries.push(`${name}.${field}`);
            return { docs: field === 'commentsCount' ? [{ id: 's1' }] : [] };
          },
        }),
        doc: (id: string) => ({
          ...ref(`stories/${id}`),
          get: async () => ({ exists: true, data: () => ({ paragraphCommentsCount: id === 's1' ? 1 : 0 }) }),
          collection: () => ({
            where: (field: string) => ({
              get: async () => {
                queries.push(`${id}.comments.${field}`);
                return { docs: (comments[id] ?? []).map(data => ({ data: () => data })) };
              },
            }),
          }),
        }),
      }),
      collectionGroup: () => ({
        get: async () => ({ docs: [
          statDoc('s1', 'c1', { commentsCount: 2, paragraphCounts: { a: 1 } }),
          statDoc('s2', 'c9', { commentsCount: 3 }),
        ] }),
      }),
    };
    const fixed = await reconcileParagraphsOnly(db, { dryRun: false, log: () => undefined });
    expect(queries).toEqual(expect.arrayContaining(['s1.comments.chapterId', 's2.comments.chapterId']));
    expect(writes).toEqual([{ path: 'stories/s2/chapterStats/c9', data: { commentsCount: 0 } }]);
    expect(fixed).toBe(1);
  });
});
