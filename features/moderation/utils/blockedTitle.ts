// Hikâye adında ağır küfür var mı? Ad ana sayfada ve aramada herkese görünür.
// Hikâyenin İÇİNE bakılmaz: "Bluma özgür platform" ilkesi metinde geçerlidir.
//
// Sunucudaki eşi server/shared/blockedTitle.js (eski sürümlerden gelen adları
// gizler). Listeler birebir aynı kalmalı (__tests__/blockedTitle.test.ts karşılaştırır).

/** Türkçe harfiyle aranır: "sık", "sıkı", "götür", "Amina" ve "Niger" takılmasın. */
export const EXACT = ['sik', 'göt', 'götü', 'götün', 'götüm', 'götüne', 'amına', 'amk', 'amq',
  'pussy', 'cunt', 'nigger', 'niggers'];
export const PREFIX = ['siktir', 'sikti', 'sikiş', 'sikey', 'siker', 'sikik', 'sikim', 'sikme', 'amınako', 'götveren'];
/** Aksansız ve çift harfler teke indirilmiş aranır: "yarrak", "yaraaak", "0rospu", "amcik". */
export const FOLDED_PREFIX = ['yarak', 'yarag', 'dalyarak', 'orospu', 'amcik', 'amcig', 'aminako', 'tasak',
  'gotveren', 'porno', 'fuck', 'motherfuck'];

const LEET: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', '@': 'a', $: 's' };
const FOLD: Record<string, string> = { ı: 'i', ş: 's', ç: 'c', ğ: 'g', ö: 'o', ü: 'u' };

const lower = (text: string) => text.normalize('NFKC').replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
const fold = (word: string) => word.replace(/[ışçğöü]/g, letter => FOLD[letter])
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(.)\1+/g, '$1');

/** "y a r a k" ve "y.a.r.a.k": art arda gelen tek harfler bir kelimede birleşir. */
function words(text: string) {
  const parts = text.split(/[^\p{L}\p{N}@$]+/u).filter(Boolean);
  const joined: string[] = [];
  let run = '';
  for (const part of [...parts, '  ']) {
    if (part.length === 1) { run += part; continue; }
    if (run.length > 2) joined.push(run);
    run = '';
  }
  return [...parts, ...joined];
}

export function isBlockedTitle(title?: string | null): boolean {
  if (!title) return false;
  return words(lower(title)).some(raw => {
    // Rakam yalnız harflerin arasındaysa harf sayılır: "1984" ve "4" olduğu gibi kalır.
    const word = /\p{L}/u.test(raw) ? raw.replace(/[01345@$]/g, sign => LEET[sign]) : raw;
    const calm = word.replace(/(.)\1{2,}/g, '$1');
    const folded = fold(word);
    return EXACT.includes(calm) || PREFIX.some(stem => calm.startsWith(stem))
      || FOLDED_PREFIX.some(stem => folded.startsWith(stem));
  }) || /(^|[^\p{L}])am[ıi]na\s+ko(y|d|r)/u.test(lower(title));
}
