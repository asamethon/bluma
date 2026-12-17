/**
 * OTA'nın açılışta / arka plandan dönüşte uygulanması için tüm süreler.
 * Değiştirirken docs/EAS-OTA.md "Güncellemenin uygulanması" bölümünü de güncelle.
 */

/** Sunucuya "güncelleme var mı?" sorusunun (bağlantı yoklaması dahil) en uzun süresi. */
export const OTA_CHECK_TIMEOUT_MS = 3_000;

/** Güncelleme varsa indirmenin beklenebileceği en uzun süre. */
export const OTA_DOWNLOAD_TIMEOUT_MS = 15_000;

/** İndirme bundan uzun sürerse örtüde "Yeni sürüm yükleniyor" yazısı çıkar. */
export const OTA_SLOW_NOTICE_MS = 1_500;

/** Uygulama en az bu kadar arka planda kaldıysa öne gelişte aynı akış çalışır. */
export const OTA_RESUME_AFTER_MS = 30 * 60 * 1_000;

/**
 * reloadAsync çözüldükten sonra JS'in yeniden başlaması beklenir; olmazsa
 * örtü kalkar ve uygulama açılır (sonsuz splash olmasın).
 */
export const OTA_RELOAD_GRACE_MS = 5_000;

/** Yeniden yüklemeden sonra bu süre içinde açılan JS, "yeniden yüklenmiş açılış" sayılır. */
export const OTA_RELOAD_MARKER_TTL_MS = 2 * 60 * 1_000;
