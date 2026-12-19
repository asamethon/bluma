import { hammingDistance, normalizeParagraph, paragraphKeys } from './paragraphKey';

/**
 * Paragraf yorumu çapalarını bugünkü satırlarla eşleştirme (docs/V4-FAZ3-PLANI.md §4).
 * Birim dolu satırdır: görsel paragraf `\n\n`, yorum birimi onun içindeki her `\n` satırı.
 */

/** Simhash64'te "aynı satır, küçük düzenleme" sayılan en büyük bit farkı. */
export const ANCHOR_HAMMING_LIMIT = 14;
/** Bundan kısa satırlar yalnız birebir eşleşir: kısa metnin simhash'i oynaktır. */
export const ANCHOR_MIN_WORDS = 4;

export type ChapterLine = { key: string | null; words: number };

/** Bölümün satırları, görsel paragraf sırasıyla; `lines[p][l]` p. paragrafın l. satırı. */
export function chapterLines(paragraphs: readonly string[]): ChapterLine[][] {
  // Aynı paragraf dizisi okuyucuda birkaç yerden istenir (seçimin çapası, işaretler,
  // yorum sayacı); her satırın simhash'i bir kez hesaplanır.
  const cached = linesCache.get(paragraphs);
  if (cached) return cached;
  const result = computeChapterLines(paragraphs);
  linesCache.set(paragraphs, result);
  return result;
}

const linesCache = new WeakMap<readonly string[], ChapterLine[][]>();

function computeChapterLines(paragraphs: readonly string[]): ChapterLine[][] {
  const split = paragraphs.map(paragraph => paragraph.split('\n'));
  const keys = paragraphKeys(split.flat());
  let cursor = 0;
  return split.map(lines => lines.map(line => {
    const normalized = normalizeParagraph(line);
    return { key: keys[cursor++], words: normalized ? normalized.split(' ').length : 0 };
  }));
}

export type AnchorMatch = { anchor: string; count: number };

/**
 * Çapa → satır (düz sıra). Önce birebir, sonra eşleşmemişler arasında Hamming
 * ≤ 14 olan en yakın; atama 1:1, çok yorumlu çapa önce seçer. Çapanın son bilinen
 * anahtarı (`anchors[çapa]`, yayında yeniden çapalama) varsa onunla karşılaştırılır.
 */
export function matchAnchors(
  counts: Readonly<Record<string, number>>,
  anchors: Readonly<Record<string, string>>,
  lines: readonly ChapterLine[],
): Map<number, AnchorMatch> {
  const order = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1));
  const taken = new Map<number, AnchorMatch>();
  const pending: [string, number][] = [];
  for (const [anchor, count] of order) {
    const target = anchors[anchor] ?? anchor;
    const index = lines.findIndex((line, at) => line.key === target && !taken.has(at));
    if (index >= 0) taken.set(index, { anchor, count });
    else pending.push([anchor, count]);
  }
  for (const [anchor, count] of pending) {
    const target = anchors[anchor] ?? anchor;
    let best = -1;
    let bestDistance = ANCHOR_HAMMING_LIMIT + 1;
    lines.forEach((line, at) => {
      if (!line.key || line.words < ANCHOR_MIN_WORDS || taken.has(at)) return;
      const distance = hammingDistance(line.key, target);
      if (distance < bestDistance) {
        best = at;
        bestDistance = distance;
      }
    });
    if (best >= 0) taken.set(best, { anchor, count });
  }
  return taken;
}

/**
 * Yayın yolunda yeniden çapalama: eşleşen her çapanın son bilinen anahtarı yeni
 * metindeki satırın anahtarı olur. Küçük düzenlemeler zincirlenir, sürüklenme
 * birikmez. Eşleşmeyen çapanın eski kaydı korunur. Değişiklik yoksa null.
 */
export function reanchor(
  counts: Readonly<Record<string, number>>,
  anchors: Readonly<Record<string, string>>,
  paragraphs: readonly string[],
): Record<string, string> | null {
  const lines = chapterLines(paragraphs).flat();
  const next: Record<string, string> = { ...anchors };
  let changed = false;
  for (const [index, { anchor }] of matchAnchors(counts, anchors, lines)) {
    const key = lines[index].key;
    if (!key || (anchors[anchor] ?? anchor) === key) continue;
    next[anchor] = key;
    changed = true;
  }
  return changed ? next : null;
}
