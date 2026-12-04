import { createReactionQueue, type ReactionResult } from '@/features/feed/utils/reactionQueue';

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

describe('reactionQueue', () => {
  it('uçuştayken gelen dokunuşlar yalnız son niyeti gönderir', async () => {
    const first = deferred<ReactionResult>();
    const sent: boolean[] = [];
    const settled = jest.fn();
    const queue = createReactionQueue({
      send: async (_id, _kind, on) => { sent.push(on); return sent.length === 1 ? first.promise : { active: on, count: 0 }; },
      settled,
      failed: jest.fn(),
    });
    const run = queue.want('p', 'like', true);
    void queue.want('p', 'like', false);
    void queue.want('p', 'like', true);
    void queue.want('p', 'like', false);
    first.resolve({ active: true, count: 1 });
    await run;
    expect(sent).toEqual([true, false]);
    expect(settled).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenCalledWith('p', 'like', { active: false, count: 0 });
  });

  it('niyet değişmediyse sunucu cevabı yazılır; hata geri alma çağırır', async () => {
    const settled = jest.fn();
    const failed = jest.fn();
    const ok = createReactionQueue({ send: async () => ({ active: true, count: 3 }), settled, failed });
    await ok.want('p', 'repost', true);
    expect(settled).toHaveBeenCalledWith('p', 'repost', { active: true, count: 3 });

    const error = new Error('x');
    const bad = createReactionQueue({ send: async () => { throw error; }, settled, failed });
    await bad.want('q', 'like', true);
    expect(failed).toHaveBeenCalledWith('q', 'like', true, error);
  });
});
