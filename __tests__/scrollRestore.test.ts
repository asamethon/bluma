import { restoreOffset, resumePlan } from '@/features/story/utils/scrollRestore';

const layout = { chapterIndex: 12, bodyReady: true, contentHeight: 17815, viewportHeight: 956 };

describe('restoreOffset', () => {
  it('kayıt yoksa kaymaz', () => {
    expect(restoreOffset(null, layout)).toBeNull();
  });

  it('hedef bölümün metni yerleşmeden uygulanmaz (önceki bölüm / yer tutucu)', () => {
    const pending = { chapterIndex: 12, ratio: 0.65 };
    expect(restoreOffset(pending, { ...layout, bodyReady: false, contentHeight: 4087 })).toBeNull();
    expect(restoreOffset(pending, { ...layout, chapterIndex: 0 })).toBeNull();
  });

  it('kaydedilen tabanla (içerik − görünür alan) hesaplar', () => {
    expect(restoreOffset({ chapterIndex: 12, ratio: 0.5 }, layout)).toBeCloseTo((17815 - 956) / 2);
    expect(restoreOffset({ chapterIndex: 12, ratio: 1 }, layout)).toBe(17815 - 956);
  });

  it('görünür alandan kısa bölümde ve taşan oranda sınırda kalır', () => {
    expect(restoreOffset({ chapterIndex: 12, ratio: 0.8 }, { ...layout, contentHeight: 500 })).toBe(0);
    expect(restoreOffset({ chapterIndex: 12, ratio: 1.4 }, layout)).toBe(17815 - 956);
  });
});

describe('resumePlan', () => {
  const saved = { chapterIndex: 1, scrollRatio: 0.4 };

  it('bağlantısız açılışta kayıtlı bölüme ve orana döner', () => {
    expect(resumePlan(saved, 1, null)).toEqual({ chapterIndex: 1, pending: { chapterIndex: 1, ratio: 0.4 } });
  });

  it('?chapter= kayıtlı bölümü gösteriyorsa oranı da uygular ("Kaldığın yerden devam et")', () => {
    expect(resumePlan(saved, 1, 1)).toEqual({ chapterIndex: 1, pending: { chapterIndex: 1, ratio: 0.4 } });
  });

  it('?chapter= başka bölümse o bölüm baştan açılır', () => {
    expect(resumePlan(saved, 1, 0)).toEqual({ chapterIndex: 0, pending: null });
  });

  it('kayıt yoksa: bağlantı varsa o bölüm, yoksa hiçbir şey', () => {
    expect(resumePlan(null, null, 2)).toEqual({ chapterIndex: 2, pending: null });
    expect(resumePlan(null, null, null)).toBeNull();
  });

  it('oranı sıfır olan kayıt kaydırma istemez', () => {
    expect(resumePlan({ chapterIndex: 1, scrollRatio: 0 }, 1, 1)).toEqual({ chapterIndex: 1, pending: null });
  });
});
