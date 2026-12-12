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

/** `publish_sheet_open`: yayın sayfası açıldı (4.5'te yalnız "şimdi"). */
export function trackPublishSheetOpen(firstPublish: boolean) {
  log('publish_sheet_open', { mode: 'now', first_publish: firstPublish ? 1 : 0 });
}

/** `chapter_publish`: bölüm yayınlandı; `attachments` yayınlanan bölümün ek sayısı (0-3). */
export function trackChapterPublish(attachments: number) {
  log('chapter_publish', { mode: 'now', premiere: 0, attachments });
}
