import { wellFormed } from '@/modules/bluma-selection-menu/src/wellFormed';
import { buildChapterList, buildReaderParagraphs, estimateReadingMinutes, splitStoryChapters } from '@/features/story/utils/readerContent';
import { asText, plainParagraph, splitDropCap } from '@/features/story/utils/readerSafeText';
import { lineAnchor, lineOffsets, lineSpans } from '@/features/story/utils/readerSelection';

describe('okuyucu kötü veride çökmez', () => {
  it('metin olmayan içerik boş metin sayılır', () => {
    for (const value of [12345, null, undefined, ['a'], { a: 1 }, true]) {
      const content = asText(value);
      expect(content).toBe('');
      expect(buildReaderParagraphs(content, false).paragraphs).toEqual([]);
      expect(estimateReadingMinutes(content)).toBe(1);
      expect(splitStoryChapters(content, 3)).toEqual([]);
    }
    expect(asText('metin')).toBe('metin');
  });

  it('bölüm başlığı string değilse numara künyesine düşer', () => {
    const list = buildChapterList(['A', 42, null, { x: 1 }, '  '] as unknown[], 5);
    expect(list.map(chapter => chapter.title)).toEqual(['A', null, null, null, null]);
  });

  it('baş harf vekil çiftini bölmez', () => {
    expect(splitDropCap('Gece')).toEqual({ cap: 'G', rest: 'ece' });
    expect(splitDropCap('İstanbul')).toEqual({ cap: 'İ', rest: 'stanbul' });
    expect(splitDropCap('😀 gece')).toBeNull();
    expect(splitDropCap('👨‍👩‍👧')).toBeNull();
    expect(splitDropCap('"Gel," dedi.')).toBeNull();
    expect(splitDropCap('𝒜lfa')).toBeNull();
    expect(splitDropCap('')).toBeNull();
  });

  it('yarım emoji native metne U+FFFD olarak gider', () => {
    const emoji = '😀';
    expect(wellFormed(`a${emoji}b`)).toBe(`a${emoji}b`);
    expect(wellFormed(emoji.slice(1))).toBe('\uFFFD');
    expect(wellFormed(`x${emoji.charAt(0)}`)).toBe('x\uFFFD');
    expect(wellFormed(`${emoji.slice(1)}${emoji}${emoji.charAt(0)}`)).toBe(`\uFFFD${emoji}\uFFFD`);
    expect(wellFormed('düz metin')).toBe('düz metin');
  });

  it('hata sınırının yedeği medyayı atlar, italiği düz yazar', () => {
    expect(plainParagraph('[[img:http://x/y.gif]]')).toBe('');
    expect(plainParagraph('Bir _italik_ söz.')).toBe('Bir italik söz.');
    expect(plainParagraph(42)).toBe('');
  });

  it('gerçek bölümlerdeki biçim çeşitliliği satır yuvalarında atmaz', () => {
    const b64 = `data:image/jpeg;base64,${'QUJD'.repeat(5000)}`;
    const content = [
      '😀😀', '🌙 Gece.\n_yarım', '***', '   ', '_', '__', `[[img:${b64}]]`, `metin [[img:${b64}]] devam`,
      '[[img:http://h/p.webp#v=mp4]]', '[[img: ]]', '[[img:#v=]]', 'https://youtu.be/x', 'مرحبا', 'Son.\n\n\n',
    ].join('\n\n');
    const { paragraphs, firstTextIndex } = buildReaderParagraphs(content, false);
    expect(firstTextIndex).toBe(0);
    expect(lineOffsets(paragraphs)).toHaveLength(paragraphs.length);
    paragraphs.forEach((_paragraph, index) => expect(() => lineAnchor(paragraphs, index, 0)).not.toThrow());
    paragraphs.forEach(paragraph => paragraph.split('\n').forEach(line => expect(() => lineSpans(line, {})).not.toThrow()));
  });
});
