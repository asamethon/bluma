/**
 * Moderasyon kuyruğu (admin): şikâyet edilen gönderiler, Yazara Sor soruları ve prömiyer
 * sohbeti mesajları tek listede (PR 4.12), en çok bildirilen önce.
 * Karar optimistic: satır hemen düşer, hata olursa geri gelir.
 */
import { feedApi } from '@/features/feed/services/feedApi';
import { store } from '@/store';
import { postsRemoved } from '@/store/slices/feedSlice';
import {
  queueFailed, queueItemRemoved, queueReceived, queueRequested, queueRestored, toastShown,
} from '@/store/slices/safetySlice';
import i18n from '@/i18n';
import { getAuth, getIdTokenResult } from '@react-native-firebase/auth';
import { logger } from '@/utils/logger';
import type { QueueTarget } from '../utils/queueTarget';

async function load(mode: 'refresh' | 'more') {
  const { queue } = store.getState().safety;
  if (queue.status === 'loading' || (mode === 'more' && !queue.cursor)) return;
  store.dispatch(queueRequested());
  try {
    const page = await feedApi.reportQueue({ cursor: mode === 'more' ? queue.cursor : null });
    store.dispatch(queueReceived({ ...page, append: mode === 'more' }));
  } catch (error) {
    logger.debug('[moderation] kuyruk yüklenemedi:', error);
    store.dispatch(queueFailed());
  }
}

async function resolve(target: QueueTarget, action: 'remove' | 'dismiss') {
  const before = store.getState().safety.queue.items;
  store.dispatch(queueItemRemoved(`${target.kind}:${target.id}`));
  try {
    await feedApi.resolveReports(target, action);
    if (action === 'remove' && target.kind === 'post') store.dispatch(postsRemoved({ postIds: [target.id] }));
    store.dispatch(toastShown(i18n.t(action === 'remove' ? 'safety.queue.removed' : 'safety.queue.dismissed')));
  } catch (error) {
    logger.debug('[moderation] karar geri alındı:', error);
    store.dispatch(queueRestored(before));
    store.dispatch(toastShown(i18n.t('safety.toast.failed')));
  }
}

/** Token'daki `admin` claim'i (sunucu ve firestore.rules ile aynı ölçüt). */
async function isAdmin(): Promise<boolean> {
  const user = getAuth().currentUser;
  if (!user) return false;
  try {
    const { claims } = await getIdTokenResult(user);
    return claims.admin === true;
  } catch {
    return false;
  }
}

export const moderationQueue = { load, resolve, isAdmin };
