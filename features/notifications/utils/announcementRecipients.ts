/** Yeni bölüm duyurusunda bir yayına eklenebilecek en fazla okur sayısı. */
export const MAX_READER_RECIPIENTS = 500;

/** Hikâyeyi bu kadar kez açan okur, takip etmese de yeni bölümden haberdar edilir. */
export const MIN_READER_VIEWS = 2;

/**
 * Duyuru alıcıları: önce takipçiler, sonra takipçi olmayan okurlar (en fazla
 * MAX_READER_RECIPIENTS). Tekrarsız, yazar ve boş kimlik hariç.
 */
export function announcementRecipients(
  authorId: string,
  followerIds: readonly string[],
  readerIds: readonly string[],
  maxReaders = MAX_READER_RECIPIENTS,
): string[] {
  const recipients = new Set<string>();
  followerIds.forEach(id => { if (id && id !== authorId) recipients.add(id); });
  let readers = 0;
  for (const id of readerIds) {
    if (readers >= maxReaders) break;
    if (!id || id === authorId || recipients.has(id)) continue;
    recipients.add(id);
    readers += 1;
  }
  return [...recipients];
}
