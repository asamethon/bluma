import { logger } from '@/utils/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, getFirestore } from '@react-native-firebase/firestore';
import { CONFIG_TTL_MS, DEFAULT_SEASON, READ_GRACE_MS, SEASON_ICON_IDS, STORAGE_KEYS } from '../constants';
import { HIDDEN_COLLECTIONS, needsRemoteRead, parseIconCollections, parseIconSeason, type IconCollections, type IconSeason } from '../utils/season';

type Cached = { data: Record<string, unknown> | null; fetchedAt: number };

async function readCache(key: string): Promise<Cached | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Cached) : null;
  } catch {
    return null;
  }
}

/** Firestore Timestamp önbelleğe yazılabilsin diye ISO metne çevrilir. */
function serializable(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => {
    const stamp = value as { toDate?: () => Date } | null;
    return [key, typeof stamp?.toDate === 'function' ? stamp.toDate().toISOString() : value];
  }));
}

/**
 * Sezon: önce önbellek (12 saatten yeniyse ağa gidilmez), değilse TEK getDoc.
 * Sezon dışında ve normal ikondaysa hiç okunmaz. Okuma başarısızsa önbellek,
 * o da yoksa gömülü varsayılan geçerli.
 */
export async function resolveSeason(current: string, now = Date.now()): Promise<IconSeason> {
  const cached = await readCache(STORAGE_KEYS.config);
  const fromCache = parseIconSeason(cached?.data, SEASON_ICON_IDS, DEFAULT_SEASON);
  if (!needsRemoteRead(now, current, Math.max(fromCache.endsAt, DEFAULT_SEASON.endsAt), READ_GRACE_MS)) return fromCache;
  // Geliştirmede önbellek atlanır: emülatörde pencereyi değiştirip hemen denemek için.
  if (!__DEV__ && cached && now - cached.fetchedAt < CONFIG_TTL_MS) return fromCache;
  try {
    const snapshot = await getDoc(doc(getFirestore(), 'config', 'seasonalIcon'));
    const data = snapshot.exists() ? serializable(snapshot.data() as Record<string, unknown>) : null;
    void AsyncStorage.setItem(STORAGE_KEYS.config, JSON.stringify({ data, fetchedAt: now })).catch(() => undefined);
    return parseIconSeason(data, SEASON_ICON_IDS, DEFAULT_SEASON);
  } catch (error) {
    logger.debug('Sezon ikonu ayarı okunamadı', error);
    return fromCache;
  }
}

/**
 * Kalıcı koleksiyonlar (config/appIcons → collections.<ad>.enabled). Varsayılan
 * KAPALI: belge yoksa, alan yoksa ya da okuma başarısızsa gizli. Başarılı son
 * okuma 12 saat önbellekte tutulur (geliştirmede atlanır); süresi geçmiş
 * önbelleğe okuma hatasında dönülmez.
 */
export async function resolveCollections(now = Date.now()): Promise<IconCollections> {
  const cached = await readCache(STORAGE_KEYS.collections);
  if (!__DEV__ && cached && now - cached.fetchedAt < CONFIG_TTL_MS) return parseIconCollections(cached.data);
  try {
    const snapshot = await getDoc(doc(getFirestore(), 'config', 'appIcons'));
    const data = snapshot.exists() ? (snapshot.data() as Record<string, unknown>) : null;
    void AsyncStorage.setItem(STORAGE_KEYS.collections, JSON.stringify({ data, fetchedAt: now })).catch(() => undefined);
    return parseIconCollections(data);
  } catch (error) {
    logger.debug('İkon koleksiyonları okunamadı', error);
    return HIDDEN_COLLECTIONS;
  }
}
