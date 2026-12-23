import { buildUrl, createFeedHttp, FeedApiError } from '@/features/feed/services/feedHttp';

const json = (status: number, body?: unknown) =>
  ({ status, ok: status >= 200 && status < 300, text: async () => (body === undefined ? '' : JSON.stringify(body)) }) as Response;

describe('feedHttp', () => {
  it('buildUrl boş değerleri atar ve kodlar', () => {
    expect(buildUrl('https://x', '/v1/a', { cursor: null, tag: 'ş b', limit: 20, q: '' })).toBe('https://x/v1/a?tag=%C5%9F%20b&limit=20');
  });

  it("401'de token zorla yenilenip bir kez daha denenir", async () => {
    const tokens: boolean[] = [];
    const seen: string[] = [];
    const fetchImpl = jest.fn(async (_url: string, init: RequestInit) => {
      seen.push((init.headers as Record<string, string>).Authorization);
      return seen.length === 1 ? json(401) : json(200, { ok: true });
    });
    const request = createFeedHttp({
      baseUrl: 'https://x',
      getToken: async force => { tokens.push(force); return force ? 'new' : 'old'; },
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await expect(request('GET', '/v1/a')).resolves.toEqual({ ok: true });
    expect(tokens).toEqual([false, true]);
    expect(seen).toEqual(['Bearer old', 'Bearer new']);
  });

  it('zorunlu uçta token yoksa istek atılmaz; sunucu hata kodu iletilir', async () => {
    const fetchImpl = jest.fn(async () => json(409, { error: 'already_voted' }));
    const request = createFeedHttp({ baseUrl: 'https://x', getToken: async () => null, fetchImpl: fetchImpl as unknown as typeof fetch });
    await expect(request('POST', '/v1/a', { auth: 'required' })).rejects.toMatchObject({ status: 401, code: 'unauthorized' });
    expect(fetchImpl).not.toHaveBeenCalled();
    await expect(request('POST', '/v1/a')).rejects.toMatchObject({ status: 409, code: 'already_voted' });
  });

  it('onServerTime: Date başlığı ISO olarak; başlık yoksa null', async () => {
    const seen: (string | null)[] = [];
    for (const date of ['Thu, 24 Dec 2026 04:00:00 GMT', null]) {
      const response = { ...json(200, {}), headers: { get: () => date } } as unknown as Response;
      const request = createFeedHttp({ baseUrl: 'https://x', getToken: async () => null, fetchImpl: (async () => response) as unknown as typeof fetch });
      await request('GET', '/v1/a', { onServerTime: iso => seen.push(iso) });
    }
    expect(seen).toEqual(['2026-12-24T04:00:00.000Z', null]);
  });

  it('ağ hatası ve eksik adres ayrı kodlarla döner', async () => {
    const failing = createFeedHttp({ baseUrl: 'https://x', getToken: async () => null, fetchImpl: (async () => { throw new TypeError('offline'); }) as unknown as typeof fetch });
    await expect(failing('GET', '/v1/a')).rejects.toEqual(new FeedApiError(0, 'network'));
    const unset = createFeedHttp({ baseUrl: '', getToken: async () => null });
    await expect(unset('GET', '/v1/a')).rejects.toMatchObject({ code: 'not_configured' });
  });
});
