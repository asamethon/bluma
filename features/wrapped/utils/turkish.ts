/**
 * Wrapped metinlerindeki Türkçe ekler: "Son Tren'di", "11'i", "gizemdi".
 * Ünlü uyumu son ünlüye, ünsüz benzeşmesi son harfe bakar. Rakamla biten ad
 * okunuşuna göre çekilir ("Bölüm 2'ydi").
 */
const VOWELS = 'aeıioöuü';
const HARD = 'çfhkpsşt';

const ONES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];

/** Sayının çekime giren son kelimesi: 11 → "bir", 40 → "kırk", 300 → "yüz", 2000 → "bin". */
export function spokenTail(n: number): string {
  const value = Math.abs(Math.trunc(n));
  if (value === 0) return 'sıfır';
  if (value % 10) return ONES[value % 10];
  if (value % 100) return TENS[(value % 100) / 10];
  if (value % 1000) return 'yüz';
  if (value % 1_000_000) return 'bin';
  return value % 1_000_000_000 ? 'milyon' : 'milyar';
}

/** Ekin bakacağı kelime: ad rakamla bitiyorsa okunuşu, yoksa adın kendisi. */
function stem(word: string): string {
  const trimmed = word.trim();
  // Türkçe binlik ayracı nokta: "1.204" tek sayıdır.
  const digits = /(\d[\d.]*)\D*$/.exec(trimmed);
  const lastLetter = /\p{L}(?=[^\p{L}]*$)/u.exec(trimmed);
  if (digits && (!lastLetter || lastLetter.index < digits.index)) {
    return spokenTail(Number(digits[1].replace(/\./g, '')));
  }
  return trimmed.toLocaleLowerCase('tr');
}

function lastVowel(word: string): string {
  for (let i = word.length - 1; i >= 0; i -= 1) if (VOWELS.includes(word[i])) return word[i];
  return 'e';
}

const lastLetterOf = (word: string) => /\p{L}(?=[^\p{L}]*$)/u.exec(word)?.[0] ?? '';

/** Dörtlü uyum: ı, i, u, ü. */
function narrow(word: string): string {
  const v = lastVowel(word);
  if ('aı'.includes(v)) return 'ı';
  if ('ei'.includes(v)) return 'i';
  if ('ou'.includes(v)) return 'u';
  return 'ü';
}

/** Geçmiş zaman eki (-dI): "gizem" → "di", "kurgu" → "ydu", "romantik" → "ti". */
export function pastSuffix(word: string): string {
  const s = stem(word);
  const last = lastLetterOf(s);
  const vowel = narrow(s);
  if (VOWELS.includes(last)) return `yd${vowel}`;
  return `${HARD.includes(last) ? 't' : 'd'}${vowel}`;
}

/** Üçüncü tekil iyelik (-(s)I): "11" → "i" (on biri), "2" → "si" (ikisi), "6" → "sı". */
export function possessiveSuffix(word: string): string {
  const s = stem(word);
  const vowel = narrow(s);
  return VOWELS.includes(lastLetterOf(s)) ? `s${vowel}` : vowel;
}

/** Bulunma eki (-DA): "Mart" → "ta", "Eylül" → "de", "Nisan" → "da". */
export function locativeSuffix(word: string): string {
  const s = stem(word);
  const wide = 'aıou'.includes(lastVowel(s)) ? 'a' : 'e';
  return `${HARD.includes(lastLetterOf(s)) ? 't' : 'd'}${wide}`;
}

/** Özel ad + kesme işareti: "Son Tren'di", "11'i", "7 Mart'ta". */
export const properLocative = (name: string) => `${name.trim()}'${locativeSuffix(name)}`;
export const properPast = (name: string) => `${name.trim()}'${pastSuffix(name)}`;
export const properPossessive = (name: string | number) => `${name}'${possessiveSuffix(String(name))}`;
/** Cins isim, kesmesiz: "gizemdi", "bilim kurguydu". */
export const commonPast = (word: string) => `${word}${pastSuffix(word)}`;
