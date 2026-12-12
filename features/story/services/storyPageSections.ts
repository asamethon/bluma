import type { Page } from '@/features/feed/types';
import { createSingleFlight } from '@/lib/singleFlight';
import { store } from '@/store';
import { setSoundtrack, setTopTheory } from '@/store/slices/storyPageSlice';
import { logger } from '@/utils/logger';
import { parseSoundtrack, pickTopTheory } from '../utils/storyPageSections';
import { readerRequest } from './readerApi';

/**
 * Hikâye sayfasının Soundtrack ve Teoriler bölümleri (PR 4.6, Akış servisi).
 * Soundtrack yayın listesi (`version`) değişmedikçe yeniden okunmaz; servis yanıt
 * vermezse bölüm hiç çizilmez.
 */

const singleFlight = createSingleFlight<void>();
const enc = encodeURIComponent;
const THEORY_PAGE = 20;

/** `GET /v1/stories/:id/soundtrack` (misafir de okur). */
export function loadSoundtrack(storyId: string, version: string) {
  if (store.getState().storyPage.soundtrack[storyId]?.version === version) return Promise.resolve();
  return singleFlight(`soundtrack:${storyId}:${version}`, async () => {
    try {
      const body = await readerRequest<unknown>('GET', `/v1/stories/${enc(storyId)}/soundtrack`);
      store.dispatch(setSoundtrack({ storyId, version, items: parseSoundtrack(body) }));
    } catch (error) {
      logger.debug('Soundtrack unavailable:', error);
      store.dispatch(setSoundtrack({ storyId, version, items: [] }));
    }
  });
}

/**
 * Teoriler bölümünün tek teorisi: ilk sayfadan en çok beğenilen, okurun vardığı
 * bölüme kadar (`reached`, spoiler ilerlemesi) ve hikâyenin toplam teori sayısı.
 */
export function loadTopTheory(storyId: string, reached: number) {
  if (store.getState().storyPage.topTheory[storyId]?.reached === reached) return Promise.resolve();
  return singleFlight(`theory:${storyId}:${reached}`, async () => {
    try {
      const page = await readerRequest<Page & { total?: number }>('GET', `/v1/stories/${enc(storyId)}/theories`, {
        query: { filter: 'all', limit: THEORY_PAGE },
      });
      const viewerId = store.getState().auth.user?.id ?? null;
      const post = pickTopTheory(page.items ?? [], viewerId, reached);
      store.dispatch(setTopTheory({ storyId, reached, theory: post ? { post, total: page.total ?? 0 } : null }));
    } catch (error) {
      logger.debug('Theories unavailable:', error);
      store.dispatch(setTopTheory({ storyId, reached, theory: null }));
    }
  });
}
