// features/story/utils/paragraphKey.ts'in birebir JS kopyası (ölçüm betiği için).
// Eşitliği __tests__/paragraphKeyPort.test.ts denetler: biri değişirse diğeri de.

/** Medya paragrafı (`[[img:…]]`, features/story/utils/mediaToken.ts) anahtar almaz. */
const MEDIA = /^\[\[img:.+?\]\]$/;

export function normalizeParagraph(value) {
  return value.normalize('NFC').replace(/[_*]/g, '').toLocaleLowerCase('tr')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

function fnv1a(value, basis) {
  let hash = basis >>> 0;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

function mix32(value) {
  let hash = value >>> 0;
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
  hash ^= hash >>> 16;
  return hash >>> 0;
}

const hex8 = value => (value >>> 0).toString(16).padStart(8, '0');

function simhash64(normalized) {
  const words = normalized ? normalized.split(' ') : [];
  if (!words.length) return null;
  const features = [...words];
  for (let i = 0; i + 1 < words.length; i++) features.push(`${words[i]} ${words[i + 1]}`);
  const weights = new Array(64).fill(0);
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

export const paragraphKey = paragraph => (MEDIA.test(paragraph.trim()) ? null : simhash64(normalizeParagraph(paragraph)));

export function hammingDistance(a, b) {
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
