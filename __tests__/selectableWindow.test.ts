import { chapterLines } from '@/features/story/utils/paragraphAnchors';
import { selectableWindow, viewportBandOf, VIEWPORT_BAND } from '@/features/story/utils/selectableWindow';
import reducer, { viewportBandChanged } from '@/store/slices/readerSelectionSlice';

const spans = (count: number, height = 100) => Array.from({ length: count }, (_, index) => ({ y: index * height, height }));

describe('uzun bölümde yalnız ekranın çevresi seçilebilir', () => {
  it('kaydırma konumu kaba bantlara iner', () => {
    expect(viewportBandOf(0)).toBe(0);
    expect(viewportBandOf(VIEWPORT_BAND - 1)).toBe(0);
    expect(viewportBandOf(VIEWPORT_BAND * 3 + 5)).toBe(3);
    expect(viewportBandOf(-50)).toBe(0);
  });

  it('bölüm başında: üstte pay yok, altta iki ekran', () => {
    const active = selectableWindow(spans(1500), 0, 800);
    expect(active.has(0)).toBe(true);
    expect(active.has(24)).toBe(true);
    expect(active.has(25)).toBe(false);
    expect(active.size).toBe(25);
  });

  it('pencere okurla kayar, binlerce paragrafta sabit boyda kalır', () => {
    const band = viewportBandOf(100_000);
    const active = selectableWindow(spans(1500), band, 800);
    expect(active.has(1000)).toBe(true);
    expect(active.has(990)).toBe(false);
    expect(active.has(1030)).toBe(false);
    expect(active.size).toBeLessThan(40);
  });

  it('ölçülmemiş paragraf seçilebilir sayılmaz', () => {
    const partial = [{ y: 0, height: 100 }, undefined, { y: 200, height: 100 }];
    expect([...selectableWindow(partial, 0, 800)]).toEqual([0, 2]);
  });

  it('satır karması aynı paragraf dizisi için bir kez hesaplanır', () => {
    const paragraphs = ['Bir iki üç dört beş.', 'Altı yedi\nsekiz dokuz on.'];
    const first = chapterLines(paragraphs);
    expect(chapterLines(paragraphs)).toBe(first);
    expect(chapterLines([...paragraphs])).not.toBe(first);
    expect(chapterLines([...paragraphs])).toEqual(first);
  });

  it('bant store\'da tutulur', () => {
    const state = reducer(undefined, viewportBandChanged(7));
    expect(state.viewportBand).toBe(7);
  });
});
