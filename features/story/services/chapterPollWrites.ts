import { FeedApiError } from '@/features/feed/services/feedHttp';
import { store } from '@/store';
import { setChapterPoll } from '@/store/slices/readerExtrasSlice';
import { logger } from '@/utils/logger';
import { parseChapterPoll } from '../utils/chapterPoll';
import type { PollDraft } from '../utils/chapterPollDraft';
import { chapterPollPath as path, setChapterHasPoll } from './chapterExtrasWrites';
import { loadChapterExtras } from './chapterExtras';
import { loadChapterPoll } from './chapterPolls';
import { readerRequest } from './readerApi';

/**
 * Editörün bölüm anketi (`PUT|DELETE /v1/chapters/:id/poll`, docs/V4-FAZ4-PLANI.md
 * §6/1). Anket Postgres'te, "anket var" işareti `chapterExtras.hasPoll`'da.
 * Bölüm yayındaysa sunucu değişikliği `409 poll_locked` ile reddeder; oy
 * gelmişse `409 poll_has_votes`. Store anahtarı bölüm kimliği (okuyucuyla aynı).
 */
export type PollSaveResult = 'saved' | 'locked' | 'failed';

/** Editör açılınca: ekler, ekte anket varsa anketin kendisi (tek okuma, sonra store). */
export async function loadEditorAttachments(storyId: string, chapterId: string) {
  await loadChapterExtras(storyId, chapterId);
  if (store.getState().readerExtras.byChapter[chapterId]?.hasPoll) {
    await loadChapterPoll({ storyId, chapterId, key: chapterId, demo: false });
  }
}

export async function saveChapterPoll(storyId: string, chapterId: string, draft: PollDraft): Promise<PollSaveResult> {
  try {
    const body = await readerRequest<unknown>('PUT', path(chapterId), {
      auth: 'required', body: { storyId, question: draft.question, options: draft.options, revealNext: draft.revealNext },
    });
    store.dispatch(setChapterPoll({ key: chapterId, poll: parseChapterPoll(body) }));
    await setChapterHasPoll(storyId, chapterId, true);
    return 'saved';
  } catch (error) {
    if (error instanceof FeedApiError && error.status === 409) return 'locked';
    logger.warn('Chapter poll save failed:', error);
    return 'failed';
  }
}

/** "Anketi kaldır" (yoksa 404, sorun değil). Başarısızsa anket yerinde kalır. */
export async function removeChapterPoll(storyId: string, chapterId: string) {
  try {
    await readerRequest('DELETE', path(chapterId), { auth: 'required' });
  } catch (error) {
    if (!(error instanceof FeedApiError && error.status === 404)) {
      logger.warn('Chapter poll delete failed:', error);
      return false;
    }
  }
  store.dispatch(setChapterPoll({ key: chapterId, poll: null }));
  return setChapterHasPoll(storyId, chapterId, false);
}
