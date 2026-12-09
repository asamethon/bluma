import type { ChapterCommentStats } from '@/types';
import { useMemo } from 'react';
import { chapterLines, matchAnchors, type AnchorMatch } from '../utils/paragraphAnchors';
import { useParagraphCommentsEnabled } from './useReaderFeatureGates';

/** Satırdaki işaret: çapa, yorum sayısı ve satırın bölümdeki düz sırası. */
export type LineMarker = AnchorMatch & { order: number };
/** `markers[p]`: p. görsel paragrafın satır sırası → işaret. */
export type ParagraphMarkers = ReadonlyMap<number, LineMarker>[];

/**
 * Paragraf yorum işaretleri (PR 3.9): `chapterStats.paragraphCounts` çapaları
 * bugünkü satırlarla eşlenir. Bayrak (ya da iç build demo verisi) ve okurun
 * "Paragraf yorumları" ayarı açıkken; yorum yoksa hesap da yapılmaz.
 */
export function useParagraphMarkers(
  paragraphs: readonly string[],
  stats: ChapterCommentStats | null,
): ParagraphMarkers | null {
  const enabled = useParagraphCommentsEnabled();
  const counts = stats?.paragraphCounts;
  const anchors = stats?.paragraphAnchors;

  return useMemo(() => {
    if (!enabled || !counts || !Object.keys(counts).length) return null;
    const lines = chapterLines(paragraphs);
    const matches = matchAnchors(counts, anchors ?? {}, lines.flat());
    let offset = 0;
    return lines.map(paragraph => {
      const markers = new Map<number, LineMarker>();
      paragraph.forEach((_line, index) => {
        const match = matches.get(offset + index);
        if (match) markers.set(index, { ...match, order: offset + index });
      });
      offset += paragraph.length;
      return markers;
    });
  }, [anchors, counts, enabled, paragraphs]);
}
