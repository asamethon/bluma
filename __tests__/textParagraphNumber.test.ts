import { textParagraphNumber } from '@/features/story/utils/readerContent';

const IMG = '[[img:https://example.com/a.jpg]]';
const VIDEO = '[[img:https://example.com/p.jpg#v=mp4]]';

describe('textParagraphNumber', () => {
  it('görsel yoksa görsel sırayla aynıdır', () => {
    expect(textParagraphNumber(['bir', 'iki', 'üç'], 3)).toBe(3);
  });

  it('önündeki görselleri saymaz', () => {
    // Görsel sıra: 1 metin, 2 metin, 3 görsel, 4 metin → künye "3. paragraf".
    expect(textParagraphNumber(['bir', 'iki', IMG, 'üç'], 4)).toBe(3);
  });

  it('video ve art arda görselleri de saymaz', () => {
    expect(textParagraphNumber([IMG, VIDEO, 'bir', IMG, 'iki'], 5)).toBe(2);
  });

  it('paragraflar henüz yoksa görsel sıraya düşer', () => {
    expect(textParagraphNumber([], 4)).toBe(4);
  });
});
