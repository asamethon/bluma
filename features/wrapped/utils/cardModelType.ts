import { readerType } from '../services/readerType';
import type { Block, CopyLine, ModelInput } from './cardModelBase';
import { eyebrow, say, trNumber } from './cardModelBase';
import { properPossessive } from './turkish';

/** "%62'si", "%40'ı": yüzde işareti öne, ek sayının okunuşuna göre. */
const percentOf = (value: number) => `%${properPossessive(String(value))}`;

/** Okur tipi kartı: tipin adı, sıcak bir açıklama ve tipi hak ettiren veri. */
export function readerTypeModel({ doc, voice }: ModelInput): Block[] {
  const type = readerType(doc);
  const params: CopyLine['params'] = type.key === 'night_owl' || type.key === 'weekend'
    ? { pct: percentOf(type.value) }
    : type.key === 'loyal'
      ? { total: trNumber(type.total ?? 0), part: properPossessive(trNumber(type.value)) }
      : { count: trNumber(type.value) };
  return [
    eyebrow(voice, 'readerType'),
    { kind: 'title', text: { key: `wrapped.readerTypeName.${type.key}` }, size: 56 },
    { kind: 'body', lines: [say(voice, `readerType.${type.key}`)], size: 17 },
    { kind: 'divider' },
    { kind: 'body', lines: [say(voice, `readerType.${type.key}Stat`, params)], size: 15 },
  ];
}
