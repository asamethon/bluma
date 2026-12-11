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
