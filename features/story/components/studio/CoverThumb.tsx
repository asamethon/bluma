import { StoryCover } from '@/components/ui/story-card/StoryCover';
import { Radius } from '@/constants/theme';

/** Stüdyo ve yayın akışındaki küçük kapak: ortak 2:3 kapağın rozetsiz hâli. */
export function CoverThumb({
  coverImage,
  category,
  width = 46,
}: {
  coverImage?: string;
  category?: string;
  width?: number;
}) {
  return (
    <StoryCover
      story={{ id: coverImage ?? 'draft', coverImage, category, isCompleted: false, chaptersCount: 0 }}
      radius={Radius.xs}
      showChapterBadge={false}
      style={{ width, flexShrink: 0 }}
    />
  );
}
