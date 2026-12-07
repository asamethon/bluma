import { parseMediaToken } from './mediaToken';

/**
 * Paragraf yorumlarının kalıcı anahtarı (docs/V4-FAZ3-PLANI.md §4, spike 2).
 *
 * Sıra numarası kullanılmaz: başa paragraf eklenince bütün yorumlar kayardı.
 * Anahtar, normalize edilmiş metnin kelime 1-2 gram simhash'idir (64 bit,
 * 16 hex). Benzer metnin anahtarı benzer olur: küçük düzenlemeden sonra da
 * Hamming mesafesiyle aynı paragraf bulunur (eşleştirme PR 3.9).
 */

/** NFC, `_`/`*` silinir, Türkçe küçük harf, noktalama → boşluk, boşluk sıkıştırma. */
export function normalizeParagraph(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[_*]/g, '')
    .toLocaleLowerCase('tr')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fnv1a(value: string, basis: number): number {
  let hash = basis >>> 0;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** MurmurHash3 son karıştırması: FNV'nin zayıf alt bitlerini dağıtır. */
function mix32(value: number): number {
  let hash = value >>> 0;
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
  hash ^= hash >>> 16;
  return hash >>> 0;
}

const hex8 = (value: number) => (value >>> 0).toString(16).padStart(8, '0');

/** Normalize edilmiş metnin simhash64'ü; kelime yoksa null. */
export function simhash64(normalized: string): string | null {
  const words = normalized ? normalized.split(' ') : [];
  if (!words.length) return null;
  const features = [...words];
  for (let i = 0; i + 1 < words.length; i++) features.push(`${words[i]} ${words[i + 1]}`);
  const weights = new Array<number>(64).fill(0);
  for (const feature of features) {
    const high = mix32(fnv1a(feature, 0x811c9dc5));
    const low = mix32(fnv1a(feature, 0x9e3779b9));
    for (let bit = 0; bit < 32; bit++) {
      weights[bit] += (high >>> bit) & 1 ? 1 : -1;
      weights[bit + 32] += (low >>> bit) & 1 ? 1 : -1;
    }
  }
  let high = 0;
  let low = 0;
  for (let bit = 0; bit < 32; bit++) {
    if (weights[bit] > 0) high |= 1 << bit;
    if (weights[bit + 32] > 0) low |= 1 << bit;
  }
  return `${hex8(high)}${hex8(low)}`;
}

/** Tek paragrafın anahtarı; medya ve boş kalan (`***`) paragraf null. */
export function paragraphKey(paragraph: string): string | null {
  if (parseMediaToken(paragraph)) return null;
  return simhash64(normalizeParagraph(paragraph));
}

/**
 * Bölümün paragraf anahtarları, paragraf sırasıyla. Bölümde tekrar eden metin
 * (iki ayrı "Evet." satırı) `~2`, `~3` sonekiyle ayrılır.
 */
export function paragraphKeys(paragraphs: readonly string[]): (string | null)[] {
  const seen = new Map<string, number>();
  return paragraphs.map(paragraph => {
    const key = paragraphKey(paragraph);
    if (!key) return null;
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return count === 1 ? key : `${key}~${count}`;
  });
}

/** İki anahtar arasındaki farklı bit sayısı (sonekler yok sayılır). */
export function hammingDistance(a: string, b: string): number {
  let distance = 0;
  for (let part = 0; part < 2; part++) {
    let diff = (Number.parseInt(a.slice(part * 8, part * 8 + 8), 16)
      ^ Number.parseInt(b.slice(part * 8, part * 8 + 8), 16)) >>> 0;
    while (diff) {
      diff &= diff - 1;
      distance++;
    }
  }
  return distance;
}
