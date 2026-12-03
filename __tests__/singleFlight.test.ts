import { createSingleFlight } from '@/lib/singleFlight';

describe('createSingleFlight', () => {
  it('aynı anahtarla eşzamanlı ikinci çağrı yeni iş başlatmaz', async () => {
    const run = createSingleFlight<number>();
    let calls = 0;
    let release!: (value: number) => void;
    const work = () => { calls += 1; return new Promise<number>(resolve => { release = resolve; }); };
    const first = run('s1', work);
    const second = run('s1', work);
    release(7);
    await expect(Promise.all([first, second])).resolves.toEqual([7, 7]);
    expect(calls).toBe(1);
  });

  it('iş bitince (hata dahil) anahtar serbest kalır', async () => {
    const run = createSingleFlight<string>();
    await expect(run('s1', () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    await expect(run('s1', () => Promise.resolve('tekrar'))).resolves.toBe('tekrar');
  });

  it('farklı anahtarlar birbirini beklemez', async () => {
    const run = createSingleFlight<string>();
    let calls = 0;
    const work = () => { calls += 1; return Promise.resolve('ok'); };
    await Promise.all([run('a', work), run('b', work)]);
    expect(calls).toBe(2);
  });
});
