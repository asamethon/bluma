import { FLAG_DEFAULTS } from '@/features/flags/flags';
import { mergeFlags } from '@/features/flags/utils/mergeFlags';

describe('mergeFlags', () => {
  it('cevap yoksa ya da bozuksa varsayılanlar (özellikler kapalı, otaReload açık)', () => {
    expect(mergeFlags(null)).toEqual(FLAG_DEFAULTS);
    expect(mergeFlags('x')).toEqual(FLAG_DEFAULTS);
    expect(mergeFlags({ flags: 'x' })).toEqual(FLAG_DEFAULTS);
  });

  it('yalnız bilinen ve boolean bayraklar uygulanır', () => {
    const merged = mergeFlags({ flags: { feed: true, chapterSong: 'true', bilinmeyen: true } });
    expect(merged.feed).toBe(true);
    expect(merged.chapterSong).toBe(false);
    expect(merged).not.toHaveProperty('bilinmeyen');
  });

  it('otaReload: bayrak yoksa, bozuksa ya da yanlış tipteyse açık; yalnız false kapatır', () => {
    expect(mergeFlags(null).otaReload).toBe(true);
    expect(mergeFlags({ flags: { feed: true } }).otaReload).toBe(true);
    expect(mergeFlags({ flags: { otaReload: 'false' } }).otaReload).toBe(true);
    expect(mergeFlags({ flags: { otaReload: false } }).otaReload).toBe(false);
  });

  it('varsayılan nesneyi değiştirmez', () => {
    mergeFlags({ flags: { widgets: true } });
    expect(FLAG_DEFAULTS.widgets).toBe(false);
  });
});
