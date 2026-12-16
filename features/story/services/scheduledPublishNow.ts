import { assertEmailVerified } from '@/features/auth/services/emailVerification';
import { FeedApiError } from '@/features/feed/services/feedHttp';
import i18n from '@/i18n';
import { store } from '@/store';
import { logger } from '@/utils/logger';
import type { StudioChapter } from '../utils/chapterContent';
import { refreshAuthorStory } from './authorStoryRefresh';
import { persistChapterDraft } from './chapterDraftStorage';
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

/** Yayına girecek planlı bölüm: editörden gelince önce taslak kaydedilir (son metin planlı dokümana). */
async function plannedChapter(storyId: string, chapters?: StudioChapter[]) {
  if (!chapters) return readScheduledChapter(storyId);
  const split = await persistChapterDraft(storyId, chapters);
  return split.planned && { ...split.planned, content: split.scheduled?.content ?? split.planned.content };
}

/**
 * Planlı bölümün "Şimdi yayınla"sı (Stüdyo menüsü ve editördeki PublishSheet; docs/V4-FAZ4-PLANI.md §3):
 * yayını sunucu yapar (`POST /v1/scheduled/:chapterId/publish-now`), dakikalık işin transaction'ı ve
 * duyurusuyla. Hatırlat diyene tek `chapter_reminder`, susturana bildirim yok; bu yolda istemci
 * `announceStory` ÇAĞIRMAZ. Yalnız planlı bölüm yayına girer (yayındakilerin hemen arkasına); taslaktaki
 * diğer değişiklikler taslakta kalır. Bekleyen otomatik kayıtlar önce biter (aynı kuyruk).
 * `chapters`: editördeki bölümler (verilirse önce kaydedilir).
 */
export function publishScheduledOnServer(storyId: string, chapters?: StudioChapter[]): Promise<ScheduleResult> {
  if (!store.getState().auth.user?.id) {
    return Promise.resolve({ success: false, error: i18n.t('studio.publishLoginRequired') });
  }
  return queueChapterWrite(storyId, async (): Promise<ScheduleResult> => {
    try {
      const planned = await plannedChapter(storyId, chapters);
      if (!planned) return { success: false, error: i18n.t('studio.scheduleAlreadyPublished') };
      if (!planned.content.trim()) return { success: false, error: i18n.t('studio.publishEmptyChapters') };
      const verified = await assertEmailVerified();
      if (!verified.ok) return { success: false, error: verified.error ?? i18n.t('studio.publishError') };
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
