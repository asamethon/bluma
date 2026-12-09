import {
  countsDiffer, isParagraphComment, paragraphTotals, reconcileStoryParagraphs,
} from '../server/push-worker/paragraphCounters';

const comment = (chapterId?: string, paragraphKey?: string) => ({ chapterId, paragraphKey, content: 'x' });

/** Firestore referanslarının yalnız kullanılan kısmı. */
function fakeStory(stats: Record<string, Record<string, number> | undefined>) {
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
          id, ref: ref(`stories/s/chapterStats/${id}`), data: () => ({ paragraphCounts: counts, paragraphAnchors: { a: 'z' } }),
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
    expect(fixedDry).toBe(3);
    expect(dry.writes).toEqual([]);
    expect(lines[0]).toBe('[paragraf] stories/s.paragraphCommentsCount: 5 → 3');

    const real = fakeStory({ c1: { a: 3, gone: 1 } });
    await reconcileStoryParagraphs({
      storyRef: real.storyRef, storyData: {}, comments, dryRun: false, log: () => undefined,
    });
    expect(real.writes).toEqual([
      { path: 'stories/s', data: { paragraphCommentsCount: 3 }, how: 'update' },
      { path: 'stories/s/chapterStats/c1', data: { paragraphCounts: { a: 2 } }, how: 'update' },
      { path: 'stories/s/chapterStats/c2', data: { paragraphCounts: { b: 1 } }, how: 'set' },
    ]);
  });

  it('doğru sayaçlara dokunmaz', async () => {
    const story = fakeStory({ c1: { a: 1 } });
    const fixed = await reconcileStoryParagraphs({
      storyRef: story.storyRef, storyData: { paragraphCommentsCount: 1 }, comments: [comment('c1', 'a')], dryRun: false, log: () => undefined,
    });
    expect(fixed).toBe(0);
    expect(story.writes).toEqual([]);
  });
});
