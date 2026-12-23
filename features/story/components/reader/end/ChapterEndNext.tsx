import type { Story } from '@/types';
import type { ReaderExtras } from '../../../hooks/useReaderExtras';
import { useChapterCountdown } from '../../../hooks/useChapterCountdown';
import { trackChapterEndNext } from '../../../services/readerEvents';
import { CountdownCard } from '../../countdown/CountdownCard';
import type { ReaderChaptersState, ReaderColors } from '../types';
import { ChapterEndNav } from './ChapterEndNav';
import { ChapterEndNotify } from './ChapterEndNotify';

type Props = {
  story: Story;
  colors: ReaderColors;
  chapters: ReaderChaptersState;
  index: number;
  extras: ReaderExtras;
};

/**
 * Bölüm sonunda sıradaki bölüm: plan bu bölümün hemen ardındaysa ve süre
 * dolmadıysa CountdownCard; süre dolunca (bölüm listede) sonraki bölüm kartına
 * döner. Süre dolup bölüm henüz gelmediyse geri sayım kartı "birazdan" der.
 * Geri sayım yoksa bitmemiş hikâyede "Yeni bölüm gelince haber verelim mi?".
 */
export function ChapterEndNext({ story, colors, chapters, index, extras }: Props) {
  const countdown = useChapterCountdown({
    storyId: story.id, nextChapter: extras.nextChapter, chapterIndex: index, demo: extras.demo,
  });
  const link = (at: number) => ({ number: at + 1, title: chapters.chapters[at]?.title ?? '' });
  const { info } = countdown;
  const showCountdown = !!info && (countdown.counting || !chapters.hasNext);

  return (
    <>
      {showCountdown && info && (
        <CountdownCard
          palette={colors}
          cover={story}
          number={info.number}
          title={info.title}
          publishAt={info.publishAt}
          premiere={info.premiere}
          now={countdown.now}
          status={countdown.status}
          onToggleReminder={() => countdown.toggleReminder('chapter_end')}
        />
      )}
      <ChapterEndNotify story={story} colors={colors} countdownShown={showCountdown} />
      <ChapterEndNav
        colors={colors}
        next={chapters.hasNext && !showCountdown ? link(index + 1) : null}
        previous={chapters.hasPrevious ? link(index - 1) : null}
        onNext={() => {
          trackChapterEndNext('card');
          chapters.goTo(index + 1);
        }}
        onPrevious={() => chapters.goTo(index - 1)}
      />
    </>
  );
}
