import type { ChapterCommentStats } from '@/types';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useEffect, useState } from 'react';
import { findParagraphTarget, type ParagraphTarget } from '../utils/paragraphComments';
import { useParagraphMarkers } from './useParagraphMarkers';
import { useParagraphCommentsEnabled } from './useReaderFeatureGates';

type Params = {
  storyId: string;
  /** Rotadan: `paragraph` (satır çapası), `chapter`, `commentId`. */
  link: { anchor?: string; chapter?: string; commentId?: string };
  chapterIndex: number;
  /** null: kalıcı kimlik yok (paragraf yorumu olamaz). */
  chapterId: string | null;
  /** Hikâye ve bölüm metni geldi, kimlik çözüldü. */
  chapterIdKnown: boolean;
  loading: boolean;
  paragraphs: readonly string[];
  stats: ChapterCommentStats | null;
  openParagraph: (target: ParagraphTarget) => void;
  focusOn: (paragraph: number) => void;
};

/**
 * Paragraf yorumu bildiriminden gelişte (PR 3.10.1): bölüm ve sayaçlar gelince
 * satır bulunur, okuyucu oraya kayar ve o satırın yorum sayfası açılır. Satır
 * kaybolduysa (ya da paragraf yorumları kapalıysa) genel yorum listesine döner;
 * `paragraphFallback` oradaki geri yönlendirmeyi kapatır (döngü olmasın).
 */
export function useParagraphDeepLink(params: Params) {
  const router = useRouter();
  const enabled = useParagraphCommentsEnabled();
  const markers = useParagraphMarkers(params.paragraphs, params.stats);
  const [handled, setHandled] = useState<string | null>(null);
  const { storyId, link, chapterIndex, chapterId, openParagraph, focusOn, paragraphs } = params;
  const key = link.anchor ? `${storyId}:${link.chapter}:${link.anchor}:${link.commentId}` : null;
  const ready = !!key && handled !== key && !params.loading && String(chapterIndex) === (link.chapter ?? '0')
    && params.chapterIdKnown && (!enabled || !chapterId || params.stats !== null);

  useEffect(() => {
    if (!ready || !key || !link.anchor) return;
    // Dış olay (bildirim) bir kez işlenir; sonraki render'lar yeniden açmaz.
    setHandled(key);
    const target = enabled && markers ? findParagraphTarget(paragraphs, markers, link.anchor) : null;
    if (target) {
      focusOn(target.paragraph - 1);
      openParagraph(target);
      return;
    }
    const comment = link.commentId ? `&commentId=${encodeURIComponent(link.commentId)}` : '';
    router.replace(`/story/${storyId}/comments?chapter=${chapterIndex}${comment}&paragraphFallback=1` as never);
  }, [chapterIndex, enabled, focusOn, key, link.anchor, link.commentId, markers, openParagraph, paragraphs, ready, router, storyId]);
}
