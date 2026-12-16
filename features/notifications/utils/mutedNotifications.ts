import type { Notification } from '@/types';

type NotificationType = Notification['type'];

/**
 * Hikâye susturma (karar §12-11): kullanıcının `storyMutes` kayıtlarındaki
 * hikâyelerin yeni bölüm, prömiyer ve "ertelendi" bildirimleri listede
 * görünmez. Kişinin kendi Hatırlat'ı (`chapter_reminder`) ve Haber ver'i
 * (`poll_result`) susmaz. Push tarafındaki süzgeç push-worker'da (PR 4.14).
 */
export const MUTED_NOTIFICATION_TYPES: ReadonlySet<NotificationType> = new Set<NotificationType>([
  'new_chapter', 'premiere_started', 'chapter_postponed',
]);

export function isMutedNotification(item: Notification, mutedStoryIds: ReadonlySet<string>): boolean {
  const storyId = item.data?.storyId;
  return !!storyId && mutedStoryIds.has(storyId) && MUTED_NOTIFICATION_TYPES.has(item.type);
}

/** Listede gösterilecekler (sıra korunur; susturma yoksa aynı dizi döner). */
export function visibleNotifications(items: Notification[], mutedStoryIds: readonly string[]): Notification[] {
  if (!mutedStoryIds.length) return items;
  const muted = new Set(mutedStoryIds);
  return items.filter(item => !isMutedNotification(item, muted));
}

/** Okunmamış rozeti: yalnız görünen bildirimler sayılır. */
export function unreadNotificationCount(items: Notification[], mutedStoryIds: readonly string[]): number {
  return visibleNotifications(items, mutedStoryIds).filter(item => !item.isRead).length;
}
