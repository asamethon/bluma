/** Bölüm metni yerleşince kayılacak konum (kaydırılabilir yüksekliğin oranı). */
export type PendingScroll = { chapterIndex: number; ratio: number };

type Layout = {
  /** Ekrandaki bölüm ve metni gerçekten o bölümün mü (önceki bölümün/yer tutucunun değil). */
  chapterIndex: number;
  bodyReady: boolean;
  contentHeight: number;
  viewportHeight: number;
};

/**
 * Kaldığı yere dönüşün kayılacağı nokta; henüz uygulanmamalıysa null.
 * Oran kaydedilirken `y / (içerik − görünür alan)` olarak hesaplanır
 * (readingProgress); dönüş de aynı tabanı kullanır.
 */
export function restoreOffset(pending: PendingScroll | null, layout: Layout): number | null {
  if (!pending || !layout.bodyReady || pending.chapterIndex !== layout.chapterIndex) return null;
  const scrollable = Math.max(0, layout.contentHeight - layout.viewportHeight);
  return scrollable * Math.max(0, Math.min(1, pending.ratio));
}
