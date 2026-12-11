import type { TextRow, TextSpan } from '@/modules/bluma-selection-menu/src/types';
import type { TextStyle } from 'react-native';
import { parseMediaToken, type ParsedMedia } from './mediaToken';
import { lineSpans, type LineSlot } from './readerSelection';

/**
 * Tek metin bölümü (3.11.2): ardışık metin paragrafları tek seçilebilir metinde birleşir,
 * seçim paragraflar arasında akar. Görsel/video bloğu metni böler; ilk metin paragrafı
 * büyük baş harfiyle ayrı çizilir (karar: seçenek a). Çapa birimi yine satırdır.
 */

/** Kaynak satırın birleşik metindeki yeri (UTF-16) ve yuvası. `end` satır sonu, ayraç hariç. */
export type SourceLine = { paragraph: number; line: number; start: number; end: number; slot: LineSlot };

export type TextBlock = {
  kind: 'text';
  spans: TextSpan[];
  lines: SourceLine[];
  /** Bloktaki görsel paragraflar ve birleşik metindeki başlangıçları (VoiceOver öğeleri). */
  paragraphs: number[];
  paragraphStarts: number[];
};

export type ChapterBlock =
  | { kind: 'media'; paragraph: number; media: ParsedMedia }
  | { kind: 'first'; paragraph: number }
  | TextBlock;

type Options = {
  italic: TextStyle;
  /** Paragraflar arası boş satırın stili (satır satır kipteki `marginTop` kadar). */
  gap: TextStyle;
  /** İşaretli satırın sonuna eklenecek yer tutucu (işaret onun üstüne çizilir). */
  reserve?: (paragraph: number, line: number) => TextSpan | undefined;
};

export function singleTextBlocks(
  paragraphs: readonly string[],
  firstTextIndex: number,
  slots: readonly (readonly LineSlot[])[],
  { italic, gap, reserve }: Options,
): ChapterBlock[] {
  const blocks: ChapterBlock[] = [];
  let current: TextBlock | null = null;
  let offset = 0;
  const push = (span: TextSpan) => {
    current?.spans.push(span);
    offset += span.text.length;
  };
  paragraphs.forEach((paragraph, index) => {
    const media = parseMediaToken(paragraph);
    if (media || index === firstTextIndex) {
      blocks.push(media ? { kind: 'media', paragraph: index, media } : { kind: 'first', paragraph: index });
      current = null;
      return;
    }
    if (current) {
      push({ text: '\n' });
      push({ text: '\n', style: gap });
    } else {
      current = { kind: 'text', spans: [], lines: [], paragraphs: [], paragraphStarts: [] };
      blocks.push(current);
      offset = 0;
    }
    current.paragraphs.push(index);
    current.paragraphStarts.push(offset);
    paragraph.split('\n').forEach((line, lineIndex) => {
      if (lineIndex) push({ text: '\n' });
      const start = offset;
      lineSpans(line, italic).forEach(push);
      const slot = slots[index]?.[lineIndex] ?? { anchor: null, order: 0 };
      current?.lines.push({ paragraph: index, line: lineIndex, start, end: offset, slot });
      const extra = reserve?.(index, lineIndex);
      if (extra) push(extra);
    });
  });
  return blocks;
}

/** Konumun düştüğü kaynak satır (satırlar sıralı; ayraçtaki konum önceki satıra düşer). */
export function sourceLineAt(lines: readonly SourceLine[], position: number): SourceLine | null {
  let found: SourceLine | null = null;
  for (const line of lines) {
    if (line.start > position) break;
    found = line;
  }
  return found;
}

/** Konumu içeren görünen satır. */
export function rowAt(rows: readonly TextRow[], position: number): TextRow | null {
  let found: TextRow | null = null;
  for (const row of rows) {
    if (row.start > position) break;
    found = row;
  }
  return found;
}

/** Satırlar değişmedi mi (yarım noktadan küçük fark yok sayılır). */
export function sameRows(a: readonly TextRow[], b: readonly TextRow[]): boolean {
  const near = (x: number, y: number) => Math.abs(x - y) < 0.5;
  return a.length === b.length && a.every((row, index) => {
    const other = b[index];
    return row.start === other.start && near(row.top, other.top) && near(row.right, other.right) && near(row.height, other.height);
  });
}
