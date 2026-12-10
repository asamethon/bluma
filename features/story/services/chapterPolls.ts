import { FeedApiError } from '@/features/feed/services/feedHttp';
import { createSingleFlight } from '@/lib/singleFlight';
import { store } from '@/store';
import { setChapterPoll } from '@/store/slices/readerExtrasSlice';
import type { ChapterPoll } from '@/types';
import { logger } from '@/utils/logger';
import { demoChapterPoll, demoVoteResult, parseChapterPoll, pollWithMyVote } from '../utils/chapterPoll';
import { readerRequest } from './readerApi';
import { trackChapterPoll } from './readerEvents';

/**
 * Bölüm anketi (`server/feed`, docs/V4-FAZ3-PLANI.md §7). Tek oy kuralını
 * sunucu uygular; istemci iyimser yazar, hatada geri alır. Demo verisinde
 * (iç build) sunucuya gidilmez, aynı gövde yerelde üretilir.
 */

/** `demo`: Native testler › Okuyucu demo verisi; `key` store anahtarı (demo'da bölüm anahtarı). */
export type PollTarget = { storyId: string; chapterId: string; key: string; demo: boolean };

const singleFlight = createSingleFlight<void>();
const current = (key: string) => store.getState().readerExtras.polls[key];
const put = (key: string, poll: ChapterPoll | null) => store.dispatch(setChapterPoll({ key, poll }));
const path = (chapterId: string) => `/v1/chapters/${encodeURIComponent(chapterId)}/poll`;

/** Bir kez okunur; anket yoksa (404) ya da servis yanıt vermezse kart çizilmez. */
export function loadChapterPoll(target: PollTarget, force = false) {
  if (!force && current(target.key) !== undefined) return Promise.resolve();
  return singleFlight(target.key, async () => {
    if (target.demo) return void put(target.key, demoChapterPoll());
    try {
      const body = await readerRequest<unknown>('GET', path(target.chapterId), { query: { storyId: target.storyId } });
      put(target.key, parseChapterPoll(body));
    } catch (error) {
      if (!(error instanceof FeedApiError && error.status === 404)) logger.debug('Chapter poll unavailable:', error);
      // Yenilemede (çakışma sonrası) eldeki görünüm korunur.
      if (!force) put(target.key, null);
    }
  });
}

/** Oy: değiştirilemez. Çakışmada (zaten oy verdi, kapandı) sunucunun gördüğü yeniden okunur. */
export async function voteChapterPoll(target: PollTarget, option: number) {
  const poll = current(target.key);
  if (!poll || poll.closed || poll.myVote !== null) return;
  put(target.key, pollWithMyVote(poll, option));
  trackChapterPoll('vote', target.storyId, target.chapterId);
  if (target.demo) return void put(target.key, demoVoteResult(poll, option));
  try {
    const body = await readerRequest<unknown>('POST', `${path(target.chapterId)}/vote`, {
      auth: 'required', body: { option },
    });
    put(target.key, parseChapterPoll(body) ?? pollWithMyVote(poll, option));
  } catch (error) {
    if (error instanceof FeedApiError && error.status === 409) return loadChapterPoll(target, true);
    logger.warn('Chapter poll vote failed:', error);
    put(target.key, poll);
  }
}

/** "Haber ver": sonuç açıklanınca tek bildirim (sonraki bölüm yayınında). */
export async function setChapterPollNotify(target: PollTarget, on: boolean) {
  const poll = current(target.key);
  if (!poll || poll.closed || poll.notify === on) return;
  put(target.key, { ...poll, notify: on });
  if (on) trackChapterPoll('notify', target.storyId, target.chapterId);
  if (target.demo) return;
  try {
    await readerRequest(on ? 'POST' : 'DELETE', `${path(target.chapterId)}/notify`, { auth: 'required' });
  } catch (error) {
    if (error instanceof FeedApiError && error.status === 409) return loadChapterPoll(target, true);
    logger.warn('Chapter poll notify failed:', error);
    const latest = current(target.key);
    if (latest) put(target.key, { ...latest, notify: !on });
  }
}
