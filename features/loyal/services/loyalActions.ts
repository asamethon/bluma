/**
 * Sadık Okur verisi: hikâye listesi ve profil rozetleri store'a yazılır. Liste
 * gecelik değiştiği için hikâye başına 1 saat geçerli; aynı anda gelen ikinci
 * istek yeni çağrı açmaz (rozetli yorum listesi her satırda sorar).
 */
import { createSingleFlight } from '@/lib/singleFlight';
import { store } from '@/store';
import {
  badgesFailed, badgesReceived, badgesRequested, listFailed, listReceived, listRequested,
} from '@/store/slices/loyalSlice';
import { logger } from '@/utils/logger';
import { demoBadges, demoLoyalList } from '../utils/demo';
import { isFresh } from '../utils/standing';
import { loyalApi } from './loyalApi';

const singleFlight = createSingleFlight<void>();

const demoOn = () => store.getState().authorSchedule.demoSince != null;
/** Bayrak açık ya da yazar demo verisi açık. */
export const loyalEnabled = () => store.getState().flags.values.loyalReaders || demoOn();

/** Hikâyenin listesi (taze değilse). `authorId`: demo'da yazar görünümü (sırası yok). */
export function ensureLoyalReaders(storyId: string, options: { authorId?: string; force?: boolean } = {}) {
  if (!storyId || !loyalEnabled()) return Promise.resolve();
  const entry = store.getState().loyal.lists[storyId];
  if (!options.force && entry && entry.status !== 'loading' && isFresh(entry.fetchedAt, Date.now())) return Promise.resolve();
  return singleFlight(`list:${storyId}`, async () => {
    store.dispatch(listRequested(storyId));
    if (demoOn()) {
      const viewer = store.getState().auth.user?.id;
      store.dispatch(listReceived({ storyId, list: demoLoyalList(!!viewer && viewer === options.authorId), at: Date.now() }));
      return;
    }
    try {
      const list = await loyalApi.readers(storyId);
      store.dispatch(listReceived({ storyId, list: { readers: list.readers ?? [], me: list.me }, at: Date.now() }));
    } catch (error) {
      logger.debug('Loyal readers unavailable:', error);
      store.dispatch(listFailed({ storyId, at: Date.now() }));
    }
  });
}

/** Profil rozetleri (kullanıcı başına, 1 saat). */
export function ensureBadges(userId: string) {
  if (!userId || !loyalEnabled()) return Promise.resolve();
  const entry = store.getState().loyal.badges[userId];
  if (entry && entry.status !== 'loading' && isFresh(entry.fetchedAt, Date.now())) return Promise.resolve();
  return singleFlight(`badges:${userId}`, async () => {
    store.dispatch(badgesRequested(userId));
    if (demoOn()) {
      const own = store.getState().auth.user?.id === userId;
      store.dispatch(badgesReceived({ userId, items: own ? demoBadges() : [], at: Date.now() }));
      return;
    }
    try {
      const { badges } = await loyalApi.badges(userId);
      store.dispatch(badgesReceived({ userId, items: badges ?? [], at: Date.now() }));
    } catch (error) {
      logger.debug('Reader badges unavailable:', error);
      store.dispatch(badgesFailed({ userId, at: Date.now() }));
    }
  });
}
