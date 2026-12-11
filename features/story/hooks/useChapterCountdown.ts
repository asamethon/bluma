import type { NextChapterInfo } from '@/types';
import { useNextChapterPlan } from './useNextChapterPlan';

type Params = {
  storyId: string;
  /** Hikâye dokümanındaki plan (demo'da sabit paket). */
  nextChapter: NextChapterInfo | null;
  /** Okunan bölümün sırası (0 tabanlı): plan bu bölümün hemen ardından mı. */
  chapterIndex: number;
  demo: boolean;
};

/**
 * Okuyucuda planlı sonraki bölümün geri sayımı ve hatırlatması (PR 3.13): bölüm
 * sonu kartı ve alt çubuk. Plan bu bölümün hemen ardından değilse yok. Saat ve
 * Hatırlat mantığı hikâye sayfasının bandıyla ortak (`useNextChapterPlan`).
 */
export function useChapterCountdown({ storyId, nextChapter, chapterIndex, demo }: Params) {
  const info = nextChapter && nextChapter.number === chapterIndex + 2 ? nextChapter : null;
  return useNextChapterPlan({ storyId, info, demo });
}
