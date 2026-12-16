/**
 * Soru ve yanıt metni: sunucuyla aynı sınırlar (server/feed/services/questionBox.js,
 * questionInbox.js). Kod noktası sayılır; emoji tek karakterdir.
 */
export const QUESTION_MAX = 300;
export const ANSWER_MAX = 500;

const LINK_RE = /(https?:\/\/|www\.)\S+|\b[\p{L}\p{N}-]+\.(com|net|org|io|me|ly|co|tr|xyz|link)\b/iu;

export const textLength = (text: string) => [...text].length;

/** Gönderilebilir mi; değilse ekranda gösterilecek neden (`null`: boş, sessiz). */
export function questionProblem(body: string): 'too_long' | 'links_not_allowed' | 'empty' | null {
  const trimmed = body.trim();
  if (!trimmed) return 'empty';
  if (textLength(trimmed) > QUESTION_MAX) return 'too_long';
  return LINK_RE.test(trimmed) ? 'links_not_allowed' : null;
}

export const answerReady = (body: string) => {
  const length = textLength(body.trim());
  return length > 0 && length <= ANSWER_MAX;
};

const BACK = 'aıouAIOU';
const VOWELS = 'aeıioöuüAEIİOÖUÜ';

/** Son ünlü (yoksa ince sayılır: "Mert" → e). */
function lastVowel(word: string): string {
  for (let i = word.length - 1; i >= 0; i -= 1) if (VOWELS.includes(word[i])) return word[i].toLocaleLowerCase('tr');
  return 'e';
}

/**
 * Türkçe yönelme ve tamlayan eki, kesme işaretiyle: Mert → Mert’e / Mert’in,
 * Ece → Ece’ye / Ece’nin, Işık → Işık’a / Işık’ın. Ad boşsa olduğu gibi.
 */
export function trSuffix(name: string, kind: 'dative' | 'genitive'): string {
  const word = name.trim().split(/\s+/).pop() ?? '';
  if (!word) return name;
  const vowel = lastVowel(word);
  const endsInVowel = VOWELS.includes(word[word.length - 1]);
  if (kind === 'dative') return `${name}’${endsInVowel ? 'y' : ''}${BACK.includes(vowel) ? 'a' : 'e'}`;
  const harmony = 'aı'.includes(vowel) ? 'ı' : 'ei'.includes(vowel) ? 'i' : 'ou'.includes(vowel) ? 'u' : 'ü';
  return `${name}’${endsInVowel ? 'n' : ''}${harmony}n`;
}

/** Metin parametreleri: Türkçede ekli biçimler, öbür dillerde ad olduğu gibi. */
export function nameParams(name: string, language: string) {
  const tr = language.startsWith('tr');
  return { name, nameTo: tr ? trSuffix(name, 'dative') : name, nameOf: tr ? trSuffix(name, 'genitive') : name };
}
