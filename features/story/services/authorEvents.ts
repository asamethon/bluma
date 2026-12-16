import { logger } from '@/utils/logger';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';

// Yazar ölçümü (docs/V4-FAZ4-PLANI.md §9). Fire-and-forget, kişisel veri yok;
// soru/anket metni asla gönderilmez.
const log = (name: string, params: Record<string, string | number>) => {
  logger.debug('[analytics]', name, params);
  logEvent(getAnalytics(), name, params).catch(() => {});
};

export type AttachmentKind = 'song' | 'mood' | 'poll';
export type AttachmentAction = 'add' | 'change' | 'remove';

/** `chapter_attachment_set`: editörde bölüm eki eklendi, değiştirildi ya da kaldırıldı. */
export function trackAttachmentSet(kind: AttachmentKind, action: AttachmentAction) {
  log('chapter_attachment_set', { kind, action });
}

export type PublishSheetMode = 'now' | 'schedule';
export type ChapterPublishMode = 'now' | 'now_from_schedule';
export type ScheduleChangeAction = 'time' | 'premiere_on' | 'premiere_off' | 'cancel';

/** `publish_sheet_open`: yayın sayfası açıldı (`schedule`: Stüdyo › Zamanı değiştir). */
export function trackPublishSheetOpen(firstPublish: boolean, mode: PublishSheetMode = 'now') {
  log('publish_sheet_open', { mode, first_publish: firstPublish ? 1 : 0 });
}

/**
 * `chapter_publish`: bölüm istemciden yayınlandı; `attachments` ek sayısı (0-3).
 * Planlı yayını sunucu yapar (`scheduled` modu istemciden gönderilmez); planlanırken
 * `chapter_schedule` sayılır, çift sayım yok.
 */
export function trackChapterPublish(attachments: number, mode: ChapterPublishMode = 'now', premiere = false) {
  log('chapter_publish', { mode, premiere: premiere ? 1 : 0, attachments });
}

/** `chapter_schedule`: bölüm planlandı (yalnız ilk kurulum; değişiklik `chapter_schedule_change`). */
export function trackChapterSchedule(leadHours: number, premiere: boolean, picker: 'chip' | 'test' | 'other') {
  log('chapter_schedule', { lead_hours: leadHours, premiere: premiere ? 1 : 0, picker });
}

/** `chapter_schedule_change`: zaman değişti, prömiyer açıldı/kapandı ya da plan iptal edildi. */
export function trackScheduleChange(action: ScheduleChangeAction) {
  log('chapter_schedule_change', { action });
}
