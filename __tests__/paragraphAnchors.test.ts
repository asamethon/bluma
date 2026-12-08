import {
  ANCHOR_HAMMING_LIMIT, chapterLines, matchAnchors, reanchor,
} from '@/features/story/utils/paragraphAnchors';
import { hammingDistance, paragraphKey } from '@/features/story/utils/paragraphKey';

const LONG_A = 'Şehrin ışıkları söndüğünde İpek pencereyi araladı ve sokağa uzun uzun baktı.';
const LONG_B = 'Rüzgâr, yıllardır kimsenin açmadığı çekmeceden sararmış bir mektup getirdi.';
const LONG_C = 'İlk satırı okur okumaz içinde tuhaf bir ürperti dolaştı, elleri titredi.';
const key = (text: string) => paragraphKey(text) as string;

describe('chapterLines', () => {
  it('görsel paragrafın her dolu satırı ayrı birim; tekrar eden satır ~2 alır', () => {
    const lines = chapterLines([`${LONG_A}\nEvet.`, 'Evet.\n\n', '[görsel](https://x/y.jpg)']);
    expect(lines[0].map(line => line.key)).toEqual([key(LONG_A), key('Evet.')]);
    expect(lines[0][1].words).toBe(1);
    expect(lines[1][0].key).toBe(`${key('Evet.')}~2`);
    expect(lines[1][1].key).toBeNull();
  });
});

describe('matchAnchors', () => {
  const lines = chapterLines([LONG_A, `${LONG_B}\n${LONG_C}`]).flat();

  it('birebir eşleşir; sayısız çapa yok sayılır', () => {
    const result = matchAnchors({ [key(LONG_B)]: 4, [key(LONG_C)]: 0 }, {}, lines);
    expect([...result]).toEqual([[1, { anchor: key(LONG_B), count: 4 }]]);
  });

  it('küçük düzenlemeden sonra Hamming ile aynı satırı bulur; başa satır eklemek kaydırmaz', () => {
    const edited = LONG_B.replace('getirdi', 'getirmişti');
    expect(hammingDistance(key(edited), key(LONG_B))).toBeLessThanOrEqual(ANCHOR_HAMMING_LIMIT);
    const now = chapterLines(['Yeni bir giriş paragrafı eklendi buraya bak.', LONG_A, `${edited}\n${LONG_C}`]).flat();
    const result = matchAnchors({ [key(LONG_B)]: 2, [key(LONG_A)]: 1 }, {}, now);
    expect(result.get(2)).toEqual({ anchor: key(LONG_B), count: 2 });
    expect(result.get(1)).toEqual({ anchor: key(LONG_A), count: 1 });
  });

  it('son bilinen anahtar (paragraphAnchors) çapanın yerine karşılaştırılır', () => {
    const result = matchAnchors({ eski0000eski0000: 3 }, { eski0000eski0000: key(LONG_C) }, lines);
    expect(result.get(2)).toEqual({ anchor: 'eski0000eski0000', count: 3 });
  });

  it('1:1 atama, çok yorumlu çapa önce; kısa satır yalnız birebir', () => {
    const short = chapterLines(['Evet dedi.', LONG_A]).flat();
    const result = matchAnchors({ [key('Evet dedi kız.')]: 5, [key(LONG_A)]: 1 }, {}, short);
    expect(result.has(0)).toBe(false);
    expect(result.get(1)).toEqual({ anchor: key(LONG_A), count: 1 });
    const twin = matchAnchors({ [key(LONG_A)]: 1, [key(`${LONG_A} Sonra`)]: 9 }, {}, chapterLines([LONG_A]).flat());
    expect([...twin.values()]).toHaveLength(1);
  });

  it('ilgisiz satıra bağlanmaz: çapa düşer', () => {
    const result = matchAnchors({ [key('Tamamen başka bir şey anlatan uzunca bir cümle yazdım.')]: 2 }, {}, lines);
    expect(result.size).toBe(0);
  });
});

describe('reanchor', () => {
  it('düzenlenen satırın yeni anahtarını yazar; değişiklik yoksa null', () => {
    const edited = LONG_B.replace('getirdi', 'getirmişti');
    expect(reanchor({ [key(LONG_B)]: 2 }, {}, [LONG_A, LONG_B])).toBeNull();
    expect(reanchor({ [key(LONG_B)]: 2 }, { keep: 'x' }, [LONG_A, edited]))
      .toEqual({ keep: 'x', [key(LONG_B)]: key(edited) });
  });
});
