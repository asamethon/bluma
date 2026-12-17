/**
 * Uygulamanın TEK gezinme kapısı. expo-router'ın `router`/`useRouter`'ı yerine
 * bu modül kullanılır (eslint `no-restricted-imports` doğrudan kullanımı yakalar).
 *
 * - push/navigate: yığının tepesi aynı rota+parametreyse hiçbir şey yapmaz;
 *   son açılıştan sonraki kısa kilit süresinde gelen çağrıyı (çift dokunuş) yutar.
 * - back: önceki sayfa şimdikiyle aynıysa farklı bir sayfaya kadar geri gider;
 *   yığın biterse ana sekmeye döner.
 * Karar mantığı saf ve test edilir: bkz. navDecision.ts.
 */
// eslint-disable-next-line no-restricted-imports -- sarmalanan asıl router burada
import { router as expoRouter, type Href, type ImperativeRouter } from 'expo-router';
import {
  decideBack,
  decidePush,
  hrefKey,
  stackKeys,
  type HrefInput,
  type LastPush,
  type NavState,
} from './navDecision';

type StateSource = { getRootState?: () => unknown } | null | undefined;
type StateRef = { current: StateSource };

let navigationRef: StateRef | null = null;
let lastPush: LastPush = null;

/** Kök gezgin referansı (useNavigationGuard bağlar). */
export function bindNavigationRef(ref: StateRef) {
  navigationRef = ref;
}

/** Şimdiki gezinme yığınının sayfa anahtarları (alttan üste). */
export function currentStack(): string[] {
  try {
    return stackKeys(navigationRef?.current?.getRootState?.() as NavState | undefined);
  } catch {
    return [];
  }
}

/**
 * Bir açılışa izin verilip verilmeyeceğine karar verir; izin verilirse kilidi
 * kurar. Derin bağlantılar (+native-intent) da bu kapıdan geçer.
 */
export function admitOpen(href: HrefInput): boolean {
  const key = hrefKey(href);
  const now = Date.now();
  if (decidePush(currentStack(), key, now, lastPush) !== 'go') return false;
  lastPush = { key, at: now };
  return true;
}

function guarded(open: ImperativeRouter['push']): ImperativeRouter['push'] {
  return (href, options) => {
    if (admitOpen(href as HrefInput)) open(href, options);
  };
}

function goHome() {
  expoRouter.replace('/(tabs)' as Href);
}

/** Aynı sayfaya geri dönmeyen geri. Android geri tuşu da bunu kullanır. */
export function safeBack() {
  const decision = decideBack(currentStack(), expoRouter.canGoBack());
  if (decision.kind === 'pop') {
    if (decision.count === 1) expoRouter.back();
    else expoRouter.dismiss(decision.count);
  } else if (decision.kind === 'native') expoRouter.back();
  else if (decision.kind === 'home') goHome();
}

export const router: ImperativeRouter = {
  ...expoRouter,
  push: guarded(expoRouter.push),
  navigate: guarded(expoRouter.navigate),
  back: safeBack,
};
