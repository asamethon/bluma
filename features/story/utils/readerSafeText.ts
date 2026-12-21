/**
 * Okuyucunun kötü veriye karşı korumaları (saf; RN'siz, birim testli).
 *
 * Eski sürümlerin yazdığı dokümanlarda metin alanı her zaman string değildir
 * (sayı, dizi, harita) ve bölüm içeriği yarım emoji, satır içi base64 gibi
 * beklenmedik biçimler taşıyabilir. Okuyucu bunlarda çökmez: metin olmayanı
 * boş sayar; native metin `wellFormed` ile (modules/bluma-selection-menu) gider.
 */

/** Metin alanı string değilse boş metin. */
export function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

const isHigh = (code: number) => code >= 0xd800 && code <= 0xdbff;

const DROP_CAP_RE = /^[\p{L}\p{N}]/u;

/**
 * İlk paragrafın büyük baş harfi: yalnız harf ya da rakamla başlıyorsa ve tek
 * kod birimiyse ayrılır. Emoji, tırnak, boşlukla başlayan paragrafta baş harf
 * yoktur (vekil çifti bölünmez, "�" çizilmez).
 */
export function splitDropCap(text: string): { cap: string; rest: string } | null {
  if (!DROP_CAP_RE.test(text) || isHigh(text.charCodeAt(0))) return null;
  return { cap: text.charAt(0), rest: text.slice(1) };
}

/** Hata sınırının yedeği: medya işareti atlanır, `_italik_` işaretleri düşer. */
export function plainParagraph(paragraph: unknown): string {
  const text = asText(paragraph).trim();
  if (/^\[\[img:[^\n]*\]\]$/.test(text)) return '';
  return text.replace(/_([^_\n]+)_/g, '$1');
}
