import { readerRequest } from '@/features/story/services/readerApi';
import { isNetworkOffline } from '@/hooks/useNetworkStatus';
import { store } from '@/store';
import { liveReadersReceived } from '@/store/slices/presenceSlice';
import { logger } from '@/utils/logger';
import { AppState } from 'react-native';
import { parseLiveReaderCounts } from '../utils/liveReaders';

/**
 * Görünen hikâyelerin "şu an okuyor" sayıları: ekran başına tek toplu istek,
 * ekran odaktayken 60 sn'de bir (sunucu 15 sn önbellekler). Arka planda ve
 * çevrimdışıyken istek atılmaz; hata sessizdir, rozet son bilinen hâlde kalır.
 * Aynı liste 15 sn içinde yeniden sorulmaz (sekme gidip gelince).
 */
const INTERVAL_MS = 60_000;
const FRESH_MS = 15_000;
const lastFetch = new Map<string, number>();

async function fetchCounts(idsKey: string) {
  if (isNetworkOffline() || AppState.currentState !== 'active') return;
  const last = lastFetch.get(idsKey);
  if (last && Date.now() - last < FRESH_MS) return;
  lastFetch.set(idsKey, Date.now());
  const ids = idsKey.split(',');
  try {
    const body = await readerRequest<unknown>('GET', '/v1/presence', { query: { storyIds: idsKey } });
    store.dispatch(liveReadersReceived({ ids, counts: parseLiveReaderCounts(body, ids) }));
  } catch (error) {
    logger.debug('Live readers unavailable:', error);
  }
}

/** `idsKey`: virgüllü kimlikler (`liveReaderIdsKey`). Dönen fonksiyon yoklamayı durdurur. */
export function watchLiveReaders(idsKey: string): () => void {
  void fetchCounts(idsKey);
  const timer = setInterval(() => void fetchCounts(idsKey), INTERVAL_MS);
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'active') void fetchCounts(idsKey);
  });
  return () => {
    clearInterval(timer);
    subscription.remove();
  };
}
