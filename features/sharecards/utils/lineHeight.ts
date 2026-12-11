/**
 * Kart yazılarının satır yüksekliği oranları (fontSize × oran).
 *
 * Ölçüler font dosyalarından: Spectral'in inişi 0.463 em, "İ"/"Ğ" tepesi
 * 0.867 em, rakam tepesi 0.67 em; Hanken Grotesk'in inişi 0.303 em, "İ"/"Ü"
 * tepesi 0.92 em. Satır, font doğal yüksekliğinden kısaysa Android inişi
 * korur ve fazlayı ÜSTTEN keser (görünen tepe = satır − iniş). Bu yüzden:
 *  - serif metin: 1.4 → tepe 0.94 em (Türkçe şapkalar sığar);
 *  - serif büyük rakam (yalnız rakam, "#", "."): 1.3 → tepe 0.84 em;
 *  - sans metin: 1.3 → tepe 1.0 em.
 * Kesmeyi padding'le saklamak yerine satırın kendisi yeterli yüksek tutulur.
 */
export const CARD_LINE_RATIO = { serif: 1.4, figure: 1.3, sans: 1.3 } as const;

export type CardLineKind = keyof typeof CARD_LINE_RATIO;

/** fontSize'a göre güvenli satır yüksekliği (tasarım pikselinde, yukarı yuvarlanmış). */
export const cardLineHeight = (fontSize: number, kind: CardLineKind) =>
  Math.ceil(fontSize * CARD_LINE_RATIO[kind] * 10) / 10;

/** { fontSize, lineHeight } çifti; px ölçekleyicisiyle birlikte kullanılır. */
export const cardFont = (px: (value: number) => number, fontSize: number, kind: CardLineKind) => ({
  fontSize: px(fontSize),
  lineHeight: px(cardLineHeight(fontSize, kind)),
});
