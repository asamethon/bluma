import { formatCount } from '@/utils/format';
import { useTranslation } from 'react-i18next';
import { storyDuration } from '../utils/feedFormat';

/** "12 bölüm · 96 dk · 1,2b okunma": ek, olay ve öneri kartlarının ortak satırı. */
export function useStoryMeta(story: { chaptersCount: number; readingTime: number; viewsCount: number }) {
  const { t } = useTranslation();
  const duration = storyDuration(story.readingTime);
  return [
    t('feed.storyChapters', { count: story.chaptersCount }),
    t(`feed.${duration.key}`, { count: duration.count }),
    t('feed.storyViews', { views: formatCount(story.viewsCount) }),
  ].join(' · ');
}
