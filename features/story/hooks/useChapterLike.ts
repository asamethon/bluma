import { storyActions } from '@/store/storyStore';
import { useEffect, useState } from 'react';

type ChapterLike = { liked: boolean; count: number };

type Params = {
  storyId: string;
  chapterIndex: number;
  /** undefined: bölüm metni henüz gelmedi; null: kalıcı kimlik bilinmiyor (eski yol). */
  chapterId: string | null | undefined;
  enabled: boolean;
};

/** Bölüm beğenisinin durumu; kimlik metinden çözüldüğü için metin gelince okunur. */
export function useChapterLike({ storyId, chapterIndex, chapterId, enabled }: Params) {
  const [like, setLike] = useState<ChapterLike | null>(null);

  useEffect(() => {
    setLike(null);
    if (!enabled || chapterId === undefined) return;
    const lifecycle = { active: true };
    void storyActions.getChapterLike(storyId, chapterIndex, chapterId)
      .then(value => { if (lifecycle.active) setLike(value); })
      .catch(() => {});
    return () => { lifecycle.active = false; };
  }, [chapterId, chapterIndex, enabled, storyId]);

  return { like, setLike };
}
