import { compactCount } from '@/utils/compactCount';
import { formatCount } from '@/utils/format';

/** Her dilde aynı sayılar: kısaltılmayan, ondalıklı bin, tam bin, milyon. */
const CASES: Record<string, [number, string][]> = {
  tr: [[999, '999'], [1200, '1,2 bin'], [1000, '1 bin'], [12_345, '12 bin'], [2_500_000, '2,5 mn']],
  en: [[999, '999'], [1200, '1.2K'], [1000, '1K'], [12_345, '12K'], [2_500_000, '2.5M']],
  es: [[999, '999'], [1200, '1,2 mil'], [1000, '1 mil'], [12_345, '12 mil'], [2_500_000, '2,5 M']],
  ar: [[999, '999'], [1200, '1.2 ألف'], [1000, '1 ألف'], [12_345, '12 ألف'], [2_500_000, '2.5 مليون']],
  de: [[999, '999'], [1200, '1,2 Tsd.'], [1000, '1 Tsd.'], [12_345, '12 Tsd.'], [2_500_000, '2,5 Mio.']],
  pt: [[999, '999'], [1200, '1,2 mil'], [1000, '1 mil'], [12_345, '12 mil'], [2_500_000, '2,5 M']],
  'pt-BR': [[999, '999'], [1200, '1,2 mil'], [1000, '1 mil'], [12_345, '12 mil'], [2_500_000, '2,5 mi']],
  id: [[999, '999'], [1200, '1,2 rb'], [1000, '1 rb'], [12_345, '12 rb'], [2_500_000, '2,5 jt']],
  // Doğu Asya: 10.000'e kadar gruplu tam sayı, sonra 万/만 (10.000'lik birim).
  ja: [[999, '999'], [1200, '1,200'], [10_000, '1万'], [12_345, '1.2万'], [2_500_000, '250万']],
  ko: [[999, '999'], [1200, '1,200'], [10_000, '1만'], [12_345, '1.2만'], [2_500_000, '250만']],
  zh: [[999, '999'], [1200, '1,200'], [10_000, '1万'], [12_345, '1.2万'], [2_500_000, '250万']],
};

describe('compactCount', () => {
  it('11 desteklenen dilin hepsi için durum var', () => {
    expect(Object.keys(CASES).sort()).toEqual(
      ['ar', 'de', 'en', 'es', 'id', 'ja', 'ko', 'pt', 'pt-BR', 'tr', 'zh'].sort(),
    );
  });

  describe.each(Object.entries(CASES))('%s', (language, cases) => {
    it.each(cases)('%d → %s', (value, expected) => {
      expect(compactCount(value, language)).toBe(expected);
    });
  });

  it('aşağı yuvarlar: sayaç olduğundan büyük görünmez', () => {
    expect(compactCount(1999, 'en')).toBe('1.9K');
    expect(compactCount(9999, 'tr')).toBe('9,9 bin');
    expect(compactCount(999_999, 'en')).toBe('999K');
  });

  it('kayan nokta tuzağına düşmez (2300 → 2,3; 22,99… değil)', () => {
    expect(compactCount(2300, 'tr')).toBe('2,3 bin');
    expect(compactCount(4100, 'en')).toBe('4.1K');
  });

  it('eksi, boş ve kesirli değerler güvenle gösterilir', () => {
    expect(compactCount(-1, 'tr')).toBe('0');
    expect(compactCount(undefined, 'en')).toBe('0');
    expect(compactCount(null, 'en')).toBe('0');
    expect(compactCount(1500.7, 'en')).toBe('1.5K');
  });

  it('bölgesel kod ana dile, bilinmeyen dil İngilizceye düşer', () => {
    expect(compactCount(1200, 'en-GB')).toBe('1.2K');
    expect(compactCount(1200, 'de-AT')).toBe('1,2 Tsd.');
    expect(compactCount(1200, 'fr')).toBe('1.2K');
  });

  it('formatCount uygulama dilini (testte tr) kullanır', () => {
    expect(formatCount(1200)).toBe('1,2 bin');
    expect(formatCount(1200, 'en')).toBe('1.2K');
  });
});
