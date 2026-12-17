import AsyncStorage from '@react-native-async-storage/async-storage';
import { FEED_API_URL } from '@/constants/config';
import { store } from '@/store';
import { setFlags } from '@/store/slices/flagsSlice';
import { logger } from '@/utils/logger';
import type { Flags } from '../flags';
import { mergeFlags } from '../utils/mergeFlags';

const CACHE_KEY = 'remoteFlags:v1';
const TIMEOUT_MS = 5000;

/** Son bilinen bayraklar: çevrimdışı açılış da sunucunun son kararıyla başlar. */
export async function loadCachedFlags() {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw && store.getState().flags.source === 'default') {
      store.dispatch(setFlags({ values: mergeFlags(JSON.parse(raw)), source: 'cache' }));
    }
  } catch {
    // Bozuk önbellek varsayılanları değiştirmez.
  }
}

/** Son başarılı `/config` yanıtı; yoksa ya da bozuksa varsayılanlar. Ağ beklemez (splash bunu okur). */
export async function readCachedFlags(): Promise<Flags> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    return mergeFlags(raw ? JSON.parse(raw) : null);
  } catch {
    return mergeFlags(null);
  }
}

/** Akış servisinden `GET /config`. Adres yoksa ya da istek düşerse mevcut değerler kalır. */
export async function refreshRemoteFlags() {
  if (!FEED_API_URL) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${FEED_API_URL}/config`, { signal: controller.signal });
    if (!response.ok) return;
    const body: unknown = await response.json();
    store.dispatch(setFlags({ values: mergeFlags(body), source: 'remote' }));
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(body)).catch(() => {});
  } catch (error) {
    logger.debug('Remote flags unavailable, keeping current values:', error);
  } finally {
    clearTimeout(timer);
  }
}
