import type { TextSpan } from '@/modules/bluma-selection-menu/src/types';
import type { ReaderSelection } from '@/store/slices/readerSelectionSlice';
import type { TextStyle } from 'react-native';
import { parseItalic } from './italic';
import { chapterLines } from './paragraphAnchors';
import { paragraphExcerpt, type ParagraphTarget } from './paragraphComments';

/** Akış gönderisi gövdesiyle aynı sınır (server/feed/lib/validate.js BODY_MAX). */
export const QUOTE_LIMIT = 500;

/** Seçim menüsünün maddeleri; Alıntı kartı Faz 3'te gizli. */
export type SelectionActionKey = 'share_feed' | 'comment' | 'copy';

/** Okuyucu satırı → seçilebilir metnin parçaları (`_italik_` ayrı stilde, işaretler gösterilmez). */
export function lineSpans(line: string, italic: TextStyle): TextSpan[] {
  const { display, ranges } = parseItalic(line);
  if (!ranges.length) return [{ text: display }];
  const spans: TextSpan[] = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.start > cursor) spans.push({ text: display.slice(cursor, range.start) });
    spans.push({ text: display.slice(range.start, range.end), style: italic });
    cursor = range.end;
  }
  if (cursor < display.length) spans.push({ text: display.slice(cursor) });
  return spans;
}

/**
 * Gösterilen metinden seçilen parça. `prefix`: satırın başında ayrı çizilen
 * harf (ilk paragrafın büyük baş harfi); seçim satır başından başlıyorsa eklenir.
 */
export function selectedText(display: string, start: number, end: number, prefix = ''): string {
  const text = display.slice(start, end);
  return start === 0 && prefix ? prefix + text : text;
}

/** Alıntı metni: boşluklar sıkıştırılır, gönderi sınırında "…" ile kesilir. */
export function quoteText(text: string): string {
  const plain = text.replace(/\s+/g, ' ').trim();
  const chars = [...plain];
  return chars.length > QUOTE_LIMIT ? `${chars.slice(0, QUOTE_LIMIT - 1).join('').trimEnd()}…` : plain;
}

/** "Yorum yaz": seçimin satırına paragraf yorumları sayfası; alıntı seçilen cümle. */
export function selectionCommentTarget(selection: ReaderSelection): ParagraphTarget | null {
  if (!selection.anchor) return null;
  return {
    anchor: selection.anchor,
    order: selection.order,
    excerpt: paragraphExcerpt(selection.text),
    paragraph: selection.paragraph,
    count: selection.count,
  };
}

/**
 * Her görsel paragrafın ilk satırının bölümdeki düz sırası. Karma hesabı yok:
 * uzun bölüm seçim menüsüyle de düz metin hızında açılır.
 */
export function lineOffsets(paragraphs: readonly string[]): number[] {
  let order = 0;
  return paragraphs.map(paragraph => {
    const first = order;
    order += paragraph.split('\n').length;
    return first;
  });
}

/** Satırın çapası (boş satırda null); bölümün karması ilk seçimde bir kez hesaplanır. */
export function lineAnchor(paragraphs: readonly string[], paragraph: number, line: number): string | null {
  return chapterLines(paragraphs)[paragraph]?.[line]?.key ?? null;
}
