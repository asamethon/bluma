// Sadık Okur bildirimi (v4 Faz 4, PR 4.11; plan §6.5, §7). Saf fonksiyon.
//   loyal_reader  okura: bir hikâyenin Sadık Okurlar listesine (ilk 5) girdin.
// Kimlik deterministik, okur + hikâye başına TEK: listeden düşüp yeniden giren ikinci
// bildirim almaz (createOnce var olanı atlar). Önek istemciye kapalı (firestore.rules).
// Dokununca istemci "Sadık Okur oldun" kutlamasını açar (data.storyId, data.rank).

export const loyalReaderNoticeId = (userId, storyId) => `loyalReader_${userId}_${storyId}`;

export function loyalReaderNotice({ userId, storyId, authorId, story, rank }) {
  const params = { story, rank };
  return {
    id: loyalReaderNoticeId(userId, storyId),
    doc: {
      userId, senderId: authorId, type: 'loyal_reader', isRead: false,
      title: 'Sadık Okur oldun',
      message: `"${story}" hikâyesini en çok okuyan 5 kişiden birisin.`,
      data: { storyId, storyTitle: story, rank, i18n: {
        titleKey: 'notifications.loyalReaderTitle', messageKey: 'notifications.loyalReaderMessage', params } },
    },
  };
}
