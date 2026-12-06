import type { CopyLine } from './cardModelBase';

type Translate = (key: string, params?: Record<string, unknown>) => string;

/** `$t(anahtar)` biçimli parametreleri (tür adı gibi) önce çevirir, sonra satırı. */
export function resolveCopy(t: Translate, line: CopyLine): string {
  const params = Object.fromEntries(Object.entries(line.params ?? {}).map(([name, value]) => {
    const nested = typeof value === 'string' ? /^\$t\((.+)\)$/.exec(value) : null;
    return [name, nested ? t(nested[1]) : value];
  }));
  return t(line.key, params);
}

/** Künye/eyebrow: Türkçe büyük harf (i → İ). */
export const upperTr = (text: string) => text.toLocaleUpperCase('tr-TR');
