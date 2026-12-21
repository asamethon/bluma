import { store } from '@/store';
import { engagerKey, engagersFailed, engagersReceived, engagersRequested } from '@/store/slices/engagersSlice';
import { logger } from '@/utils/logger';
import type { EngagerKind } from '../types';
import { feedApi } from './feedApi';

const PAGE = 30;

/**
 * Beğenenler / yeniden paylaşanlar sayfası. `more`: imleçle sonraki sayfa (yüklenirken ya da
 * son sayfadaysa no-op). İlk sayfa her açılışta yeniden çekilir (liste kısa ömürlü, yazar yeni
 * beğenileri görmek ister); önceki öğeler yüklenirken ekranda kalır.
 */
async function load(postId: string, kind: EngagerKind, more = false) {
  const key = engagerKey(postId, kind);
  const current = store.getState().engagers[key];
  if (more && (!current || current.status !== 'ready' || !current.cursor)) return;
  if (!more && current?.status === 'loading') return;
  store.dispatch(engagersRequested({ key, more }));
  try {
    const page = await feedApi.engagers(postId, kind, { cursor: more ? current?.cursor : null, limit: PAGE });
    store.dispatch(engagersReceived({ key, more, items: page.items, cursor: page.nextCursor, total: page.total }));
  } catch (error) {
    logger.warn('Engagers load failed:', error);
    store.dispatch(engagersFailed({ key, more }));
  }
}

export const engagerActions = {
  open: (postId: string, kind: EngagerKind) => load(postId, kind),
  loadMore: (postId: string, kind: EngagerKind) => load(postId, kind, true),
};
