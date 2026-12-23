/**
 * Akış API'sine istek atan çekirdek. Bağımlılıklar dışarıdan verilir
 * (adres, token, fetch) ki saf testlenebilsin; gerçek örnek feedApi.ts'te.
 *
 * - Girişliyse her istekte Firebase ID token gider; misafir uçlarında token yoksa
 *   istek yine atılır, zorunlu uçta FeedApiError('unauthorized').
 * - 401 gelirse token zorla yenilenip bir kez daha denenir (süresi dolmuş token).
 * - Zaman aşımı ve ağ hatası `network` koduyla döner; arayan optimistic geri alır.
 */

export class FeedApiError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
    this.name = 'FeedApiError';
  }
}

export interface FeedHttpDeps {
  baseUrl: string;
  getToken: (forceRefresh: boolean) => Promise<string | null>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export type Query = Record<string, string | number | null | undefined>;

export interface RequestOptions {
  body?: unknown;
  query?: Query;
  /** required: token yoksa istek atılmaz. */
  auth?: 'optional' | 'required';
  /** Başarılı yanıtın sunucu saati (`Date` başlığı, ISO); başlık yoksa null. */
  onServerTime?: (iso: string | null) => void;
}

/** Cihaz saati şaşabildiği için sunucununki okunur; saniye hassasiyetinde, aşağı yuvarlı. */
function serverTime(response: Response): string | null {
  const time = Date.parse(response.headers.get('date') ?? '');
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export function buildUrl(baseUrl: string, path: string, query?: Query): string {
  const params = Object.entries(query ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return `${baseUrl}${path}${params.length ? `?${params.join('&')}` : ''}`;
}

export function createFeedHttp({ baseUrl, getToken, fetchImpl = fetch, timeoutMs = 10_000 }: FeedHttpDeps) {
  async function attempt(method: string, url: string, token: string | null, body: unknown) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (token) headers.Authorization = `Bearer ${token}`;
      return await fetchImpl(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new FeedApiError(0, 'network');
    } finally {
      clearTimeout(timer);
    }
  }

  return async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    if (!baseUrl) throw new FeedApiError(0, 'not_configured');
    const url = buildUrl(baseUrl, path, options.query);
    let token = await getToken(false);
    if (!token && options.auth === 'required') throw new FeedApiError(401, 'unauthorized');
    let response = await attempt(method, url, token, options.body);
    if (response.status === 401 && token) {
      token = await getToken(true);
      response = await attempt(method, url, token, options.body);
    }
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const code = (payload as { error?: unknown } | null)?.error;
      throw new FeedApiError(response.status, typeof code === 'string' ? code : 'http_error');
    }
    options.onServerTime?.(serverTime(response));
    return payload as T;
  };
}

