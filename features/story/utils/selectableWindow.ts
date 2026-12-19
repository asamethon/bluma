/**
 * Uzun bölümde seçim menüsü (v4 3.11) her dolu satırı ayrı bir native
 * seçilebilir metin görünümü (iOS'ta UITextView) yapar: 1500 paragraflık
 * bölümde ~2700 görünüm, telefonda donma. Bu yüzden yalnız ekranın çevresindeki
 * paragraflar seçilebilir çizilir; gerisi aynı görünen düz metindir. Okur
 * kaydırdıkça pencere kaba bantlarla (VIEWPORT_BAND) kayar.
 */

/** Kaydırma konumu bu adımla bildirilir; daha sık değişim pencereyi yeniden hesaplatmaz. */
export const VIEWPORT_BAND = 400;
/** Görünür alanın üstünde ve altında seçilebilir tutulan pay (ekran yüksekliği katı). */
const ABOVE = 1;
const BELOW = 2;

/** Paragrafın gövde içindeki dikey yeri. */
export type ParagraphSpan = { y: number; height: number };

/** Kaydırma konumu (px) → bant numarası. */
export function viewportBandOf(offsetY: number): number {
  return Math.max(0, Math.floor(offsetY / VIEWPORT_BAND));
}

/**
 * Seçilebilir çizilecek paragraflar: bandın üstünden bir ekran, altından iki
 * ekran içindekiler. Ölçülmemiş paragraf (henüz yerleşmedi) dahil edilmez.
 */
export function selectableWindow(
  spans: readonly (ParagraphSpan | undefined)[],
  band: number,
  viewportHeight: number,
): ReadonlySet<number> {
  const top = band * VIEWPORT_BAND - viewportHeight * ABOVE;
  const bottom = band * VIEWPORT_BAND + viewportHeight * (1 + BELOW);
  const active = new Set<number>();
  spans.forEach((span, index) => {
    if (span && span.y + span.height >= top && span.y <= bottom) active.add(index);
  });
  return active;
}
