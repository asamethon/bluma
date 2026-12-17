// Bildirim izin listesi (v4 Faz 4, PR 4.12b; plan §12). Saf fonksiyonlar.
// `NOTICE_ALLOWLIST` (API birimi ortamı): virgülle ayrılmış uid listesi. Ayarlı ve boş değilse
// Sadık Okur (gecelik) ve dönüm noktası (dakikalık) bildirimleri YALNIZ bu uid'lere yazılır;
// listede olmayanların satırları bekler (duyurulmamış / pending), liste kalkınca gönderilebilir.
// Amaç: v4 yayınlanana kadar 3.0.1 kullanıcılarına bu türler gitmesin. Uid'ler koda, teste ya
// da /config'e yazılmaz; log yalnız sayıyı gösterir.

/** Ham değer → uid listesi (boşluk kırpılır, boş öğe ve tekrar atılır); boşsa null (süzgeç yok). */
export function parseAllowlist(raw) {
  if (typeof raw !== 'string') return null;
  const uids = [...new Set(raw.split(',').map(item => item.trim()).filter(Boolean))];
  return uids.length ? uids : null;
}

/** Açılış log satırı (uid'ler yazılmaz). */
export const allowlistLogLine = allowlist => (allowlist
  ? `[notices] izin listesi: ${allowlist.length} uid`
  : '[notices] izin listesi yok, herkese');
