import type { ChapterCommentStats, Story } from '@/types';
import { readerCommentCount } from '../utils/paragraphComments';
import { useParagraphMarkers } from './useParagraphMarkers';
import { useParagraphCommentsEnabled } from './useReaderFeatureGates';

/**
 * Alt çubuktaki yorum sayısı, genel listedekiyle aynı kuralla (bkz. readerCommentCount).
 * Paragraf yorumları kapalıysa liste hepsini gösterir: hikâyenin sayacı aynen.
 */
export function useReaderCommentCount(story: Story | null, paragraphs: readonly string[], stats: ChapterCommentStats | null) {
  const enabled = useParagraphCommentsEnabled();
  const markers = useParagraphMarkers(paragraphs, stats);
  const total = story?.commentsCount ?? 0;
  if (!enabled) return total;
  return readerCommentCount(total, story?.paragraphCommentsCount, stats?.paragraphCounts, markers);
}
