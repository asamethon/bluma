import { readerRequest } from '@/features/story/services/readerApi';
import { isNetworkOffline } from '@/hooks/useNetworkStatus';
import { AppState } from 'react-native';
import { createHeartbeat } from '../utils/liveReaders';

/**
 * Okuyucu açıkken Akış sunucusuna "şu an okuyor" sinyali (docs/V4-FAZ3-PLANI.md
 * §3). Firestore'a hiçbir şey yazılmaz. İlk sinyal 15 sn sonra, sonra 60 sn'de
 * bir; uygulama arka plana geçince durur ve çıkış bildirilir, öne dönünce yeniden
 * 15 sn bekler. Tek oturum: yeni başlangıç öncekini kapatır (idempotent).
 */
const path = (storyId: string) => `/v1/presence/${encodeURIComponent(storyId)}`;

let stopCurrent: (() => void) | null = null;

export function startReaderPresence(storyId: string): () => void {
  stopCurrent?.();
  const heartbeat = createHeartbeat({
    beat: () => readerRequest('POST', path(storyId), { auth: 'required' }),
    leave: () => readerRequest('DELETE', path(storyId), { auth: 'required' }),
    isOffline: isNetworkOffline,
    setTimer: (run, ms) => setTimeout(run, ms),
    clearTimer: timer => clearTimeout(timer as ReturnType<typeof setTimeout>),
  });
  if (AppState.currentState === 'active') heartbeat.resume();
  // 'inactive' (bildirim perdesi, uygulama değiştirici) kısa sürer: yalnız arka plan sayılır.
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'active') heartbeat.resume();
    else if (state === 'background') heartbeat.pause();
  });
  const stop = () => {
    subscription.remove();
    heartbeat.pause();
    if (stopCurrent === stop) stopCurrent = null;
  };
  stopCurrent = stop;
  return stop;
}
