/**
 * Güvenli gezinmenin saf karar mantığı (React/expo-router bağımsız, test edilir).
 *
 * Bir "sayfa anahtarı" = somut yol + sıralı sorgu parametreleri:
 * `/story/[id]` + `{ id: 'a', chapter: '2' }` → `/story/a?chapter=2`.
 * Hem href'ler (string ya da `{ pathname, params }`) hem gezgin durumundaki
 * rotalar aynı anahtara indirilir; iki sayfa anahtarları eşitse "aynı sayfa"dır.
 */

type Params = Record<string, unknown>;
export type HrefInput = string | { pathname: string; params?: Params };

/** Gezgin durumunun bize gereken kısmı (React Navigation state'iyle uyumlu). */
export type NavRoute = { name: string; params?: object; state?: NavState };
export type NavState = { type?: string; index?: number; routes: NavRoute[] };

/** Gezgin durumuna ait, href'te karşılığı olmayan iç parametreler. */
const INTERNAL_PARAMS = new Set(['screen', 'params', 'initial', 'path', 'merge', 'pop', 'state']);

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function paramText(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (Array.isArray(value)) return value.map(String).join('/');
  return String(value);
}

/** Grup `(tabs)` ve sondaki `index` atılır; boş yol `/` olur. */
function cleanPath(segments: string[]): string {
  const kept = segments.filter(s => s && s !== '.' && !/^\(.*\)$/.test(s));
  if (kept[kept.length - 1] === 'index') kept.pop();
  return `/${kept.join('/')}`;
}

/** `[id]` / `[...rest]` bölümlerini parametrelerle doldurur, kullanılanları düşer. */
function fillSegments(pathname: string, params: Params): { segments: string[]; rest: Params } {
  const rest: Params = { ...params };
  const segments = pathname.split('/').map(segment => {
    const match = /^\[(\.\.\.)?([^\]]+)\]$/.exec(segment);
    if (!match) return safeDecode(segment);
    const value = paramText(rest[match[2]]);
    delete rest[match[2]];
    return value ?? segment;
  });
  return { segments, rest };
}

function buildKey(pathname: string, params: Params): string {
  const { segments, rest } = fillSegments(pathname, params);
  const query = Object.keys(rest)
    .filter(name => !INTERNAL_PARAMS.has(name) && !name.startsWith('__') && !name.startsWith('#'))
    .map(name => [name, paramText(rest[name])] as const)
    .filter((pair): pair is readonly [string, string] => pair[1] !== null)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, value]) => `${name}=${value}`)
    .join('&');
  const path = cleanPath(segments);
  return query ? `${path}?${query}` : path;
}

/** Href'i sayfa anahtarına çevirir (`/story/a?chapter=2`). */
export function hrefKey(href: HrefInput): string {
  if (typeof href !== 'string') return buildKey(href.pathname, href.params ?? {});
  const [withoutHash] = href.split('#');
  const [pathname, search = ''] = withoutHash.split('?');
  const params: Params = {};
  for (const pair of search.split('&')) {
    if (!pair) continue;
    const [name, value = ''] = pair.split('=');
    params[safeDecode(name)] = safeDecode(value.replace(/\+/g, ' '));
  }
  return buildKey(pathname, params);
}

/** Rota durumu yoksa `params.screen` ile iç içe hedef tarif edilmiştir. */
function childState(route: NavRoute): NavState | undefined {
  if (route.state) return route.state;
  const params = route.params as Params | undefined;
  if (typeof params?.screen !== 'string') return undefined;
  return { routes: [{ name: params.screen, params: (params.params as object) ?? undefined }] };
}

/**
 * Durumu, geri tuşunun gezeceği doğrusal sayfa listesine düzleştirir (alttan
 * üste). İç içe stack'ler açılır; sekme gibi diğer gezginlerden yalnız odaktaki
 * sayfa alınır.
 */
export function stackKeys(state: NavState | undefined, prefix = ''): string[] {
  if (!state?.routes?.length) return [];
  const isStack = state.type === undefined || state.type === 'stack';
  const routes = isStack
    ? state.routes
    : [state.routes[Math.min(state.index ?? 0, state.routes.length - 1)]];
  return routes.flatMap(route => {
    const path = `${prefix}/${route.name}`;
    const nested = childState(route);
    const inner = nested ? stackKeys(nested, path) : [];
    return inner.length ? inner : [buildKey(path, (route.params as Params) ?? {})];
  });
}

export const PUSH_LOCK_MS = 450;

export type LastPush = { key: string; at: number } | null;
export type PushDecision = 'go' | 'same-page' | 'locked';

/**
 * Push/navigate kararı: yığının tepesi hedefle aynıysa hiçbir şey yapılmaz.
 * expo-router geçişleri kuyruğa alır, yığın bir sonraki kareye kadar güncellenmez;
 * o arada AYNI hedefe gelen ikinci çağrıyı (çift dokunuş, çift tetiklenen
 * effect) kısa kilit yutar. Farklı hedefler kilitlenmez: açılışta kutlama ve
 * dönüm noktası kapıları gibi art arda gelen meşru açılışlar kaybolmasın.
 */
export function decidePush(stack: string[], target: string, now: number, last: LastPush): PushDecision {
  if (stack[stack.length - 1] === target) return 'same-page';
  if (last && last.key === target && now - last.at < PUSH_LOCK_MS) return 'locked';
  return 'go';
}

export type BackDecision =
  | { kind: 'pop'; count: number }
  | { kind: 'native' }
  | { kind: 'home' }
  | { kind: 'none' };

export const HOME_KEY = '/';

/**
 * Geri kararı: şimdiki sayfayla aynı olan önceki kayıtlar atlanır, ilk farklı
 * sayfaya kadar `count` kadar geri gidilir. Yığın tek sayfaysa gezginin kendi
 * geçmişine (sekme geçmişi) bırakılır; o da yoksa ana sekmeye dönülür.
 */
export function decideBack(stack: string[], canGoBack: boolean): BackDecision {
  const top = stack.length - 1;
  if (top < 0) return canGoBack ? { kind: 'native' } : { kind: 'home' };
  let index = top - 1;
  while (index >= 0 && stack[index] === stack[top]) index -= 1;
  if (index >= 0) return { kind: 'pop', count: top - index };
  if (top === 0 && canGoBack) return { kind: 'native' };
  return stack[top] === HOME_KEY ? { kind: 'none' } : { kind: 'home' };
}
