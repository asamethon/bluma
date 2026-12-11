import { CARD_LINE_RATIO, cardFont, cardLineHeight } from '@/features/sharecards/utils/lineHeight';

// Font dosyalarından ölçüldü (em): iniş ve en yüksek glif tepesi.
const SPECTRAL = { descent: 0.463, accented: 0.867, figure: 0.67 };
const HANKEN = { descent: 0.303, accented: 0.922 };

// Android satır doğal yükseklikten kısaysa inişi korur, fazlayı üstten keser.
const visibleTop = (ratio: number, descent: number) => ratio - descent;

describe('kart satır yüksekliği', () => {
  it('her oran en az 1.2', () => {
    Object.values(CARD_LINE_RATIO).forEach(ratio => expect(ratio).toBeGreaterThanOrEqual(1.2));
  });

  it('serif metinde Türkçe şapkalı büyük harfler (İ, Ğ, Ö, Ü) sığar', () => {
    expect(visibleTop(CARD_LINE_RATIO.serif, SPECTRAL.descent)).toBeGreaterThan(SPECTRAL.accented);
  });

  it('serif büyük rakamların tepesi sığar', () => {
    expect(visibleTop(CARD_LINE_RATIO.figure, SPECTRAL.descent)).toBeGreaterThan(SPECTRAL.figure);
  });

  it('sans metinde şapkalı büyük harfler sığar', () => {
    expect(visibleTop(CARD_LINE_RATIO.sans, HANKEN.descent)).toBeGreaterThan(HANKEN.accented);
  });

  it('yukarı yuvarlar ve ölçekleyiciyle birlikte döner', () => {
    expect(cardLineHeight(87, 'figure')).toBe(113.1);
    expect(cardLineHeight(20, 'serif')).toBe(28);
    expect(cardFont(value => value * 2, 10, 'sans')).toEqual({ fontSize: 20, lineHeight: 26 });
  });
});
