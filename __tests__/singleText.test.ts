import { lineLayout } from '@/features/story/utils/readerSelection';
import { rowAt, sameRows, singleTextBlocks, sourceLineAt, type TextBlock } from '@/features/story/utils/singleText';
import { rowsFromLines } from '@/modules/bluma-selection-menu/src/types';

const italic = { fontStyle: 'italic' as const };
const gap = { lineHeight: 16 };
const paragraphs = ['Giriş paragrafı.', 'Bir _iki_.\nÜç.', 'Dört.', '[[img:https://x/y.png]]', 'Beş.'];
const slots = lineLayout(paragraphs);
const join = (block: TextBlock) => block.spans.map(span => span.text).join('');

describe('singleTextBlocks', () => {
  const blocks = singleTextBlocks(paragraphs, 0, slots, { italic, gap });

  it('ilk paragraf ayrı, görsel metni böler', () => {
    expect(blocks.map(block => block.kind)).toEqual(['first', 'text', 'media', 'text']);
  });

  it('paragraflar boş satırla birleşir, italik işaretleri düşer', () => {
    const block = blocks[1] as TextBlock;
    expect(join(block)).toBe('Bir iki.\nÜç.\n\nDört.');
    expect(block.spans.find(span => span.text === 'iki')?.style).toBe(italic);
    expect(block.spans.filter(span => span.style === gap)).toHaveLength(1);
  });

  it('satır ve paragraf başlangıçları birleşik metne göre', () => {
    const block = blocks[1] as TextBlock;
    expect(block.paragraphs).toEqual([1, 2]);
    expect(block.paragraphStarts).toEqual([0, 14]);
    expect(block.lines.map(line => [line.paragraph, line.line, line.start, line.end])).toEqual([[1, 0, 0, 8], [1, 1, 9, 12], [2, 0, 14, 19]]);
    expect(block.lines[2].slot).toEqual(slots[2][0]);
    const last = blocks[3] as TextBlock;
    expect(join(last)).toBe('Beş.');
    expect(last.paragraphStarts).toEqual([0]);
  });

  it('işaretli satıra yer tutucu eklenir, sonraki konumlar kayar', () => {
    const reserved = singleTextBlocks(paragraphs, 0, slots, {
      italic, gap, reserve: (paragraph, line) => (paragraph === 1 && line === 0 ? { text: '   ' } : undefined),
    })[1] as TextBlock;
    expect(join(reserved)).toBe('Bir iki.   \nÜç.\n\nDört.');
    expect(reserved.lines[0].end).toBe(8);
    expect(reserved.lines[1].start).toBe(12);
  });
});

describe('konum eşleme', () => {
  const block = singleTextBlocks(paragraphs, 0, slots, { italic, gap })[1] as TextBlock;

  it('seçim başı kaynak satıra, ayraç önceki satıra düşer', () => {
    expect(sourceLineAt(block.lines, 3)?.line).toBe(0);
    expect(sourceLineAt(block.lines, 13)?.paragraph).toBe(1);
    expect(sourceLineAt(block.lines, 15)?.paragraph).toBe(2);
  });

  it('RN satırlarından görünen satır başları; konumun satırı', () => {
    const rows = rowsFromLines([
      { text: 'Bir iki.\n', x: 0, y: 0, width: 50, height: 20 },
      { text: 'Üç.\n', x: 0, y: 20, width: 20, height: 20 },
      { text: '\n', x: 0, y: 40, width: 0, height: 16 },
    ]);
    expect(rows.map(row => row.start)).toEqual([0, 9, 13]);
    expect(rowAt(rows, 10)).toEqual({ start: 9, top: 20, right: 20, height: 20 });
  });
});

describe('sameRows', () => {
  const row = { start: 0, top: 0, right: 100, height: 20 };
  it('yarım noktadan küçük fark aynı sayılır, başlangıç farkı sayılmaz', () => {
    expect(sameRows([row], [{ ...row, right: 100.2 }])).toBe(true);
    expect(sameRows([row], [{ ...row, start: 1 }])).toBe(false);
    expect(sameRows([row], [])).toBe(false);
  });
});
