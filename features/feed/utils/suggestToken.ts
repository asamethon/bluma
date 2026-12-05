/**
 * Yazarken imlecin hemen önündeki #etiket ya da @anma. Karakter kuralı
 * sunucuyla ve gövde renklendirmesiyle aynı (harf, rakam, _; bkz. bodyTokens).
 * Önünde harf/rakam varsa (e-posta, "a#b") öneri açılmaz.
 */
export type SuggestToken = { kind: 'mention' | 'tag'; query: string; start: number; end: number };

const BEFORE_CURSOR = /(^|[^\p{L}\p{N}_])([#@])([\p{L}\p{N}_]{0,30})$/u;
const AFTER_CURSOR = /^[\p{L}\p{N}_]*/u;

export function activeToken(text: string, cursor: number): SuggestToken | null {
  const match = BEFORE_CURSOR.exec(text.slice(0, cursor));
  if (!match) return null;
  const start = cursor - match[2].length - match[3].length;
  // İmleç kelimenin ortasındaysa seçim kelimenin tamamını değiştirir.
  const end = cursor + (AFTER_CURSOR.exec(text.slice(cursor))?.[0].length ?? 0);
  return { kind: match[2] === '@' ? 'mention' : 'tag', query: match[3], start, end };
}

/** Seçilen öneriyi yazar; arkasına boşluk koyar (zaten varsa ikinciyi eklemez). İmleç boşluktan sonra. */
export function applySuggestion(text: string, token: SuggestToken, value: string) {
  const inserted = `${token.kind === 'mention' ? '@' : '#'}${value}`;
  const rest = text.slice(token.end);
  const spacer = rest.startsWith(' ') ? '' : ' ';
  const next = text.slice(0, token.start) + inserted + spacer + rest;
  const cursor = token.start + inserted.length + 1;
  return { text: next, cursor };
}
