import { storyActions } from '@/store/storyStore';
import type { ChapterCommentStats } from '@/types';
import { useEffect, useState } from 'react';
import { listenChapterStats } from '../services/paragraphComments';

type ChapterLike = { liked: boolean; count: number };

type Params = {
  storyId: string;
  chapterIndex: number;
  /** undefined: bölüm metni henüz gelmedi; null: kalıcı kimlik bilinmiyor (eski yol). */
  chapterId: string | null | undefined;
  enabled: boolean;
};

/**
 * Bölüm beğenisinin durumu ve aynı dokümandaki yorum sayaçları; kimlik
 * metinden çözüldüğü için metin gelince okunur. Sayaçlar dinlenir (paragraf
 * yorumu yazılınca işaret anında güncellenir), beğeni bir kez okunur.
 */
export function useChapterLike({ storyId, chapterIndex, chapterId, enabled }: Params) {
  const [like, setLike] = useState<ChapterLike | null>(null);
  const [stats, setStats] = useState<ChapterCommentStats | null>(null);

  useEffect(() => {
    setLike(null);
    if (!enabled || chapterId === undefined) return;
    const lifecycle = { active: true };
    void storyActions.getChapterLike(storyId, chapterIndex, chapterId)
      .then(value => {
        if (!lifecycle.active) return;
        setLike({ liked: value.liked, count: value.count });
      })
      .catch(() => {});
    return () => { lifecycle.active = false; };
  }, [chapterId, chapterIndex, enabled, storyId]);

  useEffect(() => {
    setStats(null);
    if (!enabled || !chapterId) return undefined;
    return listenChapterStats(storyId, chapterId, setStats);
  }, [chapterId, enabled, storyId]);

  return { like, setLike, stats };
}
