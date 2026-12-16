import { FeedApiError } from '@/features/feed/services/feedHttp';
import i18n from '@/i18n';
import { store } from '@/store';
import { logger } from '@/utils/logger';
import { refreshAuthorStory } from './authorStoryRefresh';
import { queueChapterWrite } from './chapterWriteQueue';
import { readerRequest } from './readerApi';
import { readScheduledChapter, rememberScheduled } from './scheduledChapterReads';
import type { ScheduleResult } from './scheduledChapters';
import { forgetStory } from './storyCache';

type PublishNowResponse = { status: 'published' | 'already_published'; chapterNumber?: number };

/** Sunucu hata kodu → kullanıcı metni (docs/AKIS-API.md "Şimdi yayınla"). */
export function publishNowErrorKey(error: unknown): string {
  if (!(error instanceof FeedApiError)) return 'studio.publishError';
  if (error.code === 'not_author') return 'studio.publishNotAuthor';
  if (error.code === 'not_scheduled') return 'studio.scheduleAlreadyPublished';
  if (error.code === 'story_not_found') return 'studio.publishStoryMissing';
  return 'studio.publishError';
}

/**
 * Planlı bölüm menüsünün "Şimdi yayınla"sı (docs/V4-FAZ4-PLANI.md §3): yayını sunucu
 * yapar (`POST /v1/scheduled/:chapterId/publish-now`), dakikalık işin transaction'ı ve
 * duyurusuyla. Hatırlat diyene tek `chapter_reminder`, susturana bildirim yok; bu yolda
 * istemci `announceStory` ÇAĞIRMAZ. Bekleyen otomatik kayıtlar önce biter (aynı kuyruk),
 * ki planlı bölümün son metni yayına girsin.
 */
export function publishScheduledOnServer(storyId: string): Promise<ScheduleResult> {
  if (!store.getState().auth.user?.id) {
    return Promise.resolve({ success: false, error: i18n.t('studio.publishLoginRequired') });
  }
  return queueChapterWrite(storyId, async (): Promise<ScheduleResult> => {
    try {
      const planned = await readScheduledChapter(storyId);
      if (!planned) return { success: false, error: i18n.t('studio.scheduleAlreadyPublished') };
      const result = await readerRequest<PublishNowResponse>('POST',
        `/v1/scheduled/${encodeURIComponent(planned.chapterId)}/publish-now`, { body: { storyId }, auth: 'required' });
      rememberScheduled(storyId, null);
      forgetStory(storyId);
      // Stüdyo kartı ve taslak özeti (sunucu taslağa da yazdı) bayat kalmasın.
      void refreshAuthorStory(storyId);
      if (result.status === 'already_published') {
        return { success: false, error: i18n.t('studio.scheduleAlreadyPublished') };
      }
      return { success: true };
    } catch (error) {
      logger.warn('Scheduled chapter publish-now failed:', error);
      return { success: false, error: i18n.t(publishNowErrorKey(error)) };
    }
  });
}
