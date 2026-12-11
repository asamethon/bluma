import { FeedApiError } from '@/features/feed/services/feedHttp';
import { createSingleFlight } from '@/lib/singleFlight';
import { store } from '@/store';
import { setNextChapterStatus, setServerOffset } from '@/store/slices/readerExtrasSlice';
import type { NextChapterStatus } from '@/types';
import { logger } from '@/utils/logger';
import { demoNextChapterStatus, parseNextChapterStatus, withReminder } from '../utils/nextChapterStatus';
import { readerRequest } from './readerApi';
import { trackReminderSet } from './readerEvents';

/**
 * Planlı bölümün "N kişi bekliyor" ve "Hatırlat" durumu (`server/feed`,
 * docs/V4-FAZ3-PLANI.md §7). Hatırlatma kaydı sunucuda kişi başına tek satır
 * (`chapter_watchers` birincil anahtarı); yayında kişiye tek bildirim gider.
 * İstemci iyimser yazar, hatada geri alır. Demo verisinde sunucuya gidilmez.
 */

/** `key` store anahtarı (demo'da `demo:` önekli); `chapterId` planlı bölüm. */
export type ReminderTarget = { storyId: string; chapterId: string; key: string; demo: boolean };

/** Hatırlat'ın dokunulduğu yer (`reminder_set.src`). */
export type ReminderSource = 'chapter_end' | 'bottom_bar' | 'story_page';

const singleFlight = createSingleFlight<void>();
const current = (key: string) => store.getState().readerExtras.nextChapters[key];
const put = (key: string, status: NextChapterStatus | null) => store.dispatch(setNextChapterStatus({ key, status }));
const path = (storyId: string) => `/v1/stories/${encodeURIComponent(storyId)}/next-chapter`;

function accept(target: ReminderTarget, body: unknown) {
  const parsed = parseNextChapterStatus(body);
  // Sunucu başka bölümü planlıyorsa (yazar planı değiştirdi) hatırlatma gösterilmez.
  put(target.key, parsed && parsed.status.chapterId === target.chapterId ? parsed.status : null);
  if (parsed?.serverNow) store.dispatch(setServerOffset(parsed.serverNow - Date.now()));
}

/** Bir kez okunur; plan sunucuda yoksa (404) ya da servis yanıt vermezse hatırlatma çizilmez. */
export function loadNextChapterStatus(target: ReminderTarget, force = false) {
  if (!force && current(target.key) !== undefined) return Promise.resolve();
  return singleFlight(target.key, async () => {
    if (target.demo) return void put(target.key, demoNextChapterStatus(target.chapterId));
    try {
      accept(target, await readerRequest<unknown>('GET', path(target.storyId)));
    } catch (error) {
      if (!(error instanceof FeedApiError && error.status === 404)) logger.debug('Next chapter unavailable:', error);
      if (!force) put(target.key, null);
    }
  });
}

/** "Hatırlat" / kaldır. Çakışmada (kendi hikâyesi, plan değişti) sunucunun gördüğü yeniden okunur. */
export async function setNextChapterReminder(target: ReminderTarget, on: boolean, source: ReminderSource) {
  const status = current(target.key);
  if (!status || status.reminded === on) return;
  put(target.key, withReminder(status, on));
  if (on) trackReminderSet(source);
  if (target.demo) return;
  try {
    accept(target, await readerRequest<unknown>(on ? 'POST' : 'DELETE', `${path(target.storyId)}/remind`, {
      auth: 'required',
    }));
  } catch (error) {
    if (error instanceof FeedApiError && (error.status === 409 || error.status === 404)) {
      return loadNextChapterStatus(target, true);
    }
    logger.warn('Next chapter reminder failed:', error);
    const latest = current(target.key);
    if (latest) put(target.key, withReminder(latest, !on));
  }
}
