import { withTimeout } from '@/utils/withTimeout';

describe('withTimeout', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('zamanında sonuçlanan sözün değerini döner', async () => {
    await expect(withTimeout(Promise.resolve(true), 1000, false)).resolves.toBe(true);
  });

  it('hiç sonuçlanmayan sözde süre dolunca yedek değere düşer', async () => {
    const pending = withTimeout(new Promise<boolean>(() => {}), 1000, false);
    jest.advanceTimersByTime(1000);
    await expect(pending).resolves.toBe(false);
  });

  it('reddi olduğu gibi geçirir ve zamanlayıcıyı temizler', async () => {
    await expect(withTimeout(Promise.reject(new Error('x')), 1000, false)).rejects.toThrow('x');
    expect(jest.getTimerCount()).toBe(0);
  });
});
