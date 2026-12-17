import { restoreOffset } from '@/features/story/utils/scrollRestore';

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
