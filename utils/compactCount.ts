import type { AppLanguage } from '@/i18n';

/**
 * Kısaltılmış sayaç biçimi, dile göre (1.200 → tr "1,2 bin", en "1.2K", ja "1,200", 12.000 → ja "1.2万").
 *
 * Neden Intl `notation: 'compact'` değil: Hermes'te her sürümde yok, Jest'teki
 * (Node ICU) çıktıyla cihazdaki çıktı ayrışır. Tablo deterministik ve 11 dilin
 * hepsi tip düzeyinde zorunlu (`Record<AppLanguage, …>`).
 *
 * Değer aşağı yuvarlanır (1.999 → "1,9 bin"): sayaç olduğundan fazla görünmez.
 */
interface CompactUnits {
  /** Ondalık ayırıcı. */
  decimal: ',' | '.';
  /** Binlik gruplama (yalnız kısaltılmayan sayılarda, ör. CJK'de 1.000–9.999). */
  group: string;
  thousand: string;
  million: string;
  /** Doğu Asya dilleri 10.000'lik birimle sayar (万/만); varsa bin birimi kullanılmaz. */
  myriad?: string;
}

const UNITS: Record<AppLanguage, CompactUnits> = {
  en: { decimal: '.', group: ',', thousand: 'K', million: 'M' },
  tr: { decimal: ',', group: '.', thousand: ' bin', million: ' mn' },
  es: { decimal: ',', group: '.', thousand: ' mil', million: ' M' },
  ar: { decimal: '.', group: ',', thousand: ' ألف', million: ' مليون' },
  de: { decimal: ',', group: '.', thousand: ' Tsd.', million: ' Mio.' },
  pt: { decimal: ',', group: ' ', thousand: ' mil', million: ' M' },
  'pt-BR': { decimal: ',', group: '.', thousand: ' mil', million: ' mi' },
  id: { decimal: ',', group: '.', thousand: ' rb', million: ' jt' },
  ja: { decimal: '.', group: ',', thousand: '千', million: '百万', myriad: '万' },
  ko: { decimal: '.', group: ',', thousand: '천', million: '백만', myriad: '만' },
  zh: { decimal: '.', group: ',', thousand: '千', million: '百万', myriad: '万' },
};

function unitsFor(language: string): CompactUnits {
  if (language in UNITS) return UNITS[language as AppLanguage];
  const base = language.split('-')[0];
  return base in UNITS ? UNITS[base as AppLanguage] : UNITS.en;
}

/** n / unit; 10'un altındaysa tek ondalık (aşağı yuvarlanmış, ",0" atılır), değilse tam sayı. Tam sayı aritmetiği: 2300/1000*10 = 22,999… tuzağı yok. */
function scaled(n: number, unit: number, decimal: string) {
  const tenths = Math.floor((n * 10) / unit);
  if (tenths >= 100) return String(Math.floor(n / unit));
  return tenths % 10 === 0 ? String(tenths / 10) : `${Math.floor(tenths / 10)}${decimal}${tenths % 10}`;
}

const grouped = (n: number, sep: string) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);

export function compactCount(value: number | null | undefined, language: string): string {
  const n = Math.max(0, Math.floor(value ?? 0));
  const u = unitsFor(language);
  if (u.myriad) {
    if (n < 10_000) return grouped(n, u.group);
    return `${scaled(n, 10_000, u.decimal)}${u.myriad}`;
  }
  if (n < 1_000) return String(n);
  if (n < 1_000_000) return `${scaled(n, 1_000, u.decimal)}${u.thousand}`;
  return `${scaled(n, 1_000_000, u.decimal)}${u.million}`;
}
