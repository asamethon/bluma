import { isInternalBuild } from '@/features/devtools/utils/internalBuild';

/**
 * YouTube oynatıcısının tanı günlüğü (yalnız development/preview build'i):
 * Native testler → "YouTube hata ayıklama" paneli okur. Oynatıcı iletileri,
 * WebView'ın gerçek boyutu, kaynak ve yükleme olayları burada birikir; okuyucu
 * kapansa da kalır.
 */
export type YouTubeDebugEntry = { at: number; kind: string; detail: string };

const LIMIT = 80;
let entries: readonly YouTubeDebugEntry[] = [];
let lastDiag: string | null = null;
const listeners = new Set<() => void>();

export function recordYouTube(kind: string, detail = '') {
  if (!isInternalBuild) return;
  if (kind === 'diag') lastDiag = detail;
  entries = [...entries.slice(1 - LIMIT), { at: Date.now(), kind, detail }];
  listeners.forEach(listener => listener());
}

export function clearYouTubeDebug() {
  entries = [];
  lastDiag = null;
  listeners.forEach(listener => listener());
}

export const youTubeDebugEntries = () => entries;
export const lastYouTubeDiag = () => lastDiag;

export function subscribeYouTubeDebug(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Karşılaştırma için: açıkken oynatıcı sayfayı Hosting'den yükler (varsayılan:
 * uygulama paketindeki kopya). Yalnız panelden değişir, uygulama kapanınca söner.
 */
let hostingSource = false;
export const prefersHostingSource = () => isInternalBuild && hostingSource;
export function setHostingSource(value: boolean) {
  hostingSource = value;
  listeners.forEach(listener => listener());
}
