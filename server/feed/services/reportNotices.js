// Şikâyet sonucu bildirimi: moderatör kuyruğu kapatınca şikâyet edenlere
// Firestore `notifications` dokümanı yazılır (Admin SDK; istemci kuralı yok).
//
// Eski istemciler `report_resolved` türünü tanımaz: genel zil ikonu ve
// dokümandaki yazılı başlık/metin görünür (çeviri anahtarı yoksa yazılı
// metne düşer), dokununca bir yere gitmez. Push da yazılı metinle gider.
// v4 istemcisi metni `data.i18n` tarifinden okuyanın dilinde üretir.

const COPY = {
  removed: {
    title: 'Şikâyetin sonuçlandı',
    message: 'Bildirdiğin gönderi topluluk kurallarına aykırı bulundu ve kaldırıldı. Teşekkürler.',
    titleKey: 'notifications.reportRemovedTitle',
    messageKey: 'notifications.reportRemovedMessage',
  },
  dismissed: {
    title: 'Şikâyetin incelendi',
    message: 'Bildirdiğin gönderide kural ihlali bulmadık. Görmek istemiyorsan kişiyi sessize alabilir ya da engelleyebilirsin.',
    titleKey: 'notifications.reportDismissedTitle',
    messageKey: 'notifications.reportDismissedMessage',
  },
};

/**
 * Bir şikâyet edene gidecek dokümanın alanları (zaman damgaları hariç).
 * Gönderen alıcının kendisi: moderatörün kimliği bildirimde görünmez
 * (verify_email ile aynı desen).
 */
export function reportNotice(reporterId, outcome, postId) {
  const copy = COPY[outcome];
  if (!copy) throw new Error(`bilinmeyen sonuç: ${outcome}`);
  return {
    userId: reporterId,
    senderId: reporterId,
    type: 'report_resolved',
    title: copy.title,
    message: copy.message,
    data: { outcome, postId, i18n: { titleKey: copy.titleKey, messageKey: copy.messageKey, params: {} } },
    isRead: false,
  };
}

/** Testlerde ve kimlik bilgisi olmayan ortamda: hiçbir şey yazmaz. */
export const noopNotifier = {
  reportResolved: async () => {}, readerNotices: async () => {}, questionNotices: async () => {},
  postNotices: async () => ({ created: 0, skipped: 0, failed: 0, failedIds: [] }), recipientProfiles: async () => new Map(),
};
