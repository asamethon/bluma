import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import { useAppSelector } from '@/store/hooks';
import type { ChapterCommentStats } from '@/types';
import { useMemo } from 'react';
import { chapterLines, matchAnchors, type AnchorMatch } from '../utils/paragraphAnchors';

/** `markers[p]`: p. görsel paragrafın satır sırası → çapa ve yorum sayısı. */
export type ParagraphMarkers = ReadonlyMap<number, AnchorMatch>[];

/**
 * Paragraf yorum işaretleri (PR 3.9): `chapterStats.paragraphCounts` çapaları
 * bugünkü satırlarla eşlenir. Bayrak (ya da iç build demo verisi) ve okurun
 * "Paragraf yorumları" ayarı açıkken; yorum yoksa hesap da yapılmaz.
 */
export function useParagraphMarkers(
  paragraphs: readonly string[],
  stats: ChapterCommentStats | null,
): ParagraphMarkers | null {
  const demo = useAppSelector(state => state.readerExtras.demo) && isInternalBuild;
  const flag = useAppSelector(state => state.flags.values.paragraphComments);
  const wanted = useAppSelector(state => state.preferences.paragraphComments);
  const enabled = (flag || demo) && wanted;
  const counts = stats?.paragraphCounts;
  const anchors = stats?.paragraphAnchors;

  return useMemo(() => {
    if (!enabled || !counts || !Object.keys(counts).length) return null;
    const lines = chapterLines(paragraphs);
    const matches = matchAnchors(counts, anchors ?? {}, lines.flat());
    let offset = 0;
    return lines.map(paragraph => {
      const markers = new Map<number, AnchorMatch>();
      paragraph.forEach((_line, index) => {
        const match = matches.get(offset + index);
        if (match) markers.set(index, match);
      });
      offset += paragraph.length;
      return markers;
    });
  }, [anchors, counts, enabled, paragraphs]);
}
