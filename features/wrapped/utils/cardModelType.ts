import type { ReaderType } from '../services/readerType';
import { readerType } from '../services/readerType';
import type { Block, CopyLine, ModelInput } from './cardModelBase';
import { eyebrow, say, trNumber } from './cardModelBase';
import { properPossessive } from './turkish';

/** "%62'si", "%40'ı": yüzde işareti öne, ek sayının okunuşuna göre. */
const percentOf = (value: number) => `%${properPossessive(String(value))}`;

/**
 * Tür Tutkunu başlığındaki tür adı: tür etiketi ("Gizem", "Bilim Kurgu");
 * etiketi sıfat olanlar ("Romantik", "Fantastik") için ad hâli.
 */
const NOUN_FORM = new Set(['romance', 'fantasy']);
const genreName = (genre: string) => (NOUN_FORM.has(genre) ? `$t(wrapped.devoteeGenre.${genre})` : `$t(genres.${genre})`);

/** Bu kadar saatli anın altında yüzde abartılı durur ("%67" yerine "3 anının 2'si"). */
const PERCENT_MIN_MOMENTS = 8;

/** Sadık Okur'da hepsi aynı yazardansa "2'si" yerine "ikisi de", 3+ için "hepsi". */
const loyalSuffix = (type: ReaderType) => {
  if (type.value !== type.total) return '';
  return type.value === 2 ? 'Both' : 'All';
};

/** Gece / hafta sonu az anda sayıyla anlatılır: ayrı metin anahtarı. */
function statKey(type: ReaderType) {
  if (type.key === 'loyal') return `readerType.loyalStat${loyalSuffix(type)}`;
  return (type.key === 'night_owl' || type.key === 'weekend') && (type.total ?? 0) < PERCENT_MIN_MOMENTS
    ? `readerType.${type.key}StatCount` : `readerType.${type.key}Stat`;
}

function statParams(type: ReaderType): CopyLine['params'] {
  switch (type.key) {
    case 'night_owl':
    case 'weekend':
      return (type.total ?? 0) < PERCENT_MIN_MOMENTS
        ? { total: trNumber(type.total ?? 0), part: properPossessive(trNumber(type.part ?? 0)) }
        : { pct: percentOf(type.value) };
    case 'loyal':
      return { total: trNumber(type.total ?? 0), part: properPossessive(trNumber(type.value)) };
    case 'devotee':
      return { total: trNumber(type.total ?? 0), part: properPossessive(trNumber(type.value)), genre: `$t(genres.${type.genre})` };
    default:
      return { count: trNumber(type.value) };
  }
}

/** Okur tipi kartı: tipin adı, sıcak bir açıklama ve tipi hak ettiren veri. */
export function readerTypeModel({ doc, voice }: ModelInput): Block[] {
  const type = readerType(doc);
  const title: CopyLine = type.key === 'devotee'
    ? { key: 'wrapped.readerTypeName.devotee', params: { genre: genreName(type.genre ?? 'other') } }
    : { key: `wrapped.readerTypeName.${type.key}` };
  return [
    eyebrow(voice, 'readerType'),
    { kind: 'title', text: title, size: 56 },
    { kind: 'body', lines: [say(voice, `readerType.${type.key}`)], size: 17 },
    { kind: 'divider' },
    { kind: 'body', lines: [say(voice, statKey(type), statParams(type))], size: 15 },
  ];
}
