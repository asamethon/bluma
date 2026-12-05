import { useAppSelector } from '@/store/hooks';
import { useEffect, useState } from 'react';
import { discoverActions } from '../services/discoverActions';
import { ensureProgress } from '../services/spoilerProgress';
import { listKeys } from '../utils/listKeys';
import { veiledTheoryCount } from '../utils/spoiler';

export type TheoryFilter = 'all' | 'author_liked' | 'most_discussed' | 'chapter';

/**
 * Teoriler sayfasının durumu: süzgeç (ekrana özel), okurun bölümü, hikâyenin
 * adı/bölüm kimlikleri ve örtülü teori sayısı. "N. bölüm" süzgeci okurun
 * vardığı bölümün teorilerini gösterir.
 */
export function useTheories(storyId: string) {
  const [filter, setFilter] = useState<TheoryFilter>('all');
  const reached = useAppSelector(s => s.spoiler.reached[storyId]);
  const brief = useAppSelector(s => s.discover.stories[storyId]);
  const stats = useAppSelector(s => s.discover.theories[storyId]);
  // Künye Firestore'dan gelmezse (ör. silinmiş hikâye) teorilerin bölüm bağındaki ad kullanılır.
  const linkedTitle = useAppSelector(s => {
    const first = s.feed.lists[listKeys.theories(storyId, 'all', null)]?.keys[0];
    const meta = first ? s.feed.items[first] : undefined;
    return meta && meta.type !== 'board' ? s.feed.posts[meta.postId]?.chapterLink?.storyTitle ?? null : null;
  });

  // Cihazdaki okuma ilerlemesi ve hikâye künyesi: hikâye başına bir kez, idempotent.
  useEffect(() => {
    void ensureProgress(storyId);
    void discoverActions.loadStoryBrief(storyId);
  }, [storyId]);

  const current = reached ?? 0;
  const chapterId = current > 0 ? brief?.chapterIds[current - 1] ?? null : null;
  const serverFilter = filter === 'chapter' ? 'all' : filter;
  const listChapter = filter === 'chapter' ? chapterId : null;

  return {
    filter,
    setFilter,
    reached: current,
    chapterId,
    storyTitle: brief?.title ?? linkedTitle,
    total: stats?.total ?? null,
    veiled: stats && reached !== undefined ? veiledTheoryCount(stats.chapters, current) : 0,
    list: listKeys.theories(storyId, serverFilter, listChapter),
    fetchPage: discoverActions.theoriesFetcher(storyId, serverFilter, listChapter),
  };
}
