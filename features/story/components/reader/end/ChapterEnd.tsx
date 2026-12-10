import { Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { NextReadsSection } from '@/features/story/components/NextReadsSection';
import type { Story } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { ReaderExtras } from '../../../hooks/useReaderExtras';
import { useChapterPoll } from '../../../hooks/useChapterPoll';
import { useOpenChapterComments } from '../../../hooks/useOpenChapterComments';
import { trackChapterEndNext, trackChapterShare } from '../../../services/readerEvents';
import { readerStyles } from '../../../styles/readerStyles';
import type { ReaderChaptersState, ReaderColors, ReaderStoryState, ReaderUiState } from '../types';
import { ChapterEndActions } from './ChapterEndActions';
import { ChapterEndAuthor } from './ChapterEndAuthor';
import { ChapterEndNav } from './ChapterEndNav';
import { ChapterPollCard } from './ChapterPollCard';
import { endStyles as styles } from './endStyles';

type Props = {
  story: Story;
  colors: ReaderColors;
  reader: ReaderStoryState;
  chapters: ReaderChaptersState;
  ui: ReaderUiState;
  extras: ReaderExtras;
};

/**
 * Bölüm sonu (PR 3.12, `chapterEnd` bayrağı): anket → sonraki bölüm kartı →
 * beğen / yorum / paylaş (bölüm sayıları) → yazar ve takip. Önceki bölüm
 * sessiz bir satırda. Hikâye bittiyse en altta sıradaki okumalar.
 */
export function ChapterEnd({ story, colors, reader, chapters, ui, extras }: Props) {
  const { t } = useTranslation();
  const { colors: app } = useTheme();
  const index = reader.chapterIndex;
  const chapterId = reader.chapterId;
  const poll = useChapterPoll({
    storyId: story.id,
    chapterId,
    chapterKey: extras.chapterKey,
    hasPoll: extras.extras?.hasPoll === true,
    demo: extras.demo,
  });
  const openComments = useOpenChapterComments(story.id, index, chapterId);
  const link = (at: number) => ({ number: at + 1, title: chapters.chapters[at]?.title ?? '' });
  const finished = !chapters.hasNext && story.isCompleted === true;

  return (
    <>
      <View style={readerStyles.endRule}>
        <View style={[readerStyles.endRuleLine, { backgroundColor: colors.border }]} />
        <View style={[readerStyles.endRuleDot, { backgroundColor: app.bloom }]} />
        <View style={[readerStyles.endRuleLine, { backgroundColor: colors.border }]} />
      </View>
      <View style={styles.stack}>
        {poll.poll && (
          <ChapterPollCard
            poll={poll.poll}
            colors={colors}
            chapterNumber={index + 1}
            authorName={story.author?.displayName || t('common.author')}
            onVote={poll.vote}
            onToggleNotify={poll.toggleNotify}
          />
        )}
        <ChapterEndNav
          colors={colors}
          next={chapters.hasNext ? link(index + 1) : null}
          previous={chapters.hasPrevious ? link(index - 1) : null}
          onNext={() => {
            trackChapterEndNext('card');
            chapters.goTo(index + 1);
          }}
          onPrevious={() => chapters.goTo(index - 1)}
        />
        <ChapterEndActions
          colors={colors}
          like={reader.chapterLike}
          comments={extras.stats ? extras.stats.commentsCount : null}
          onLike={reader.toggleChapterLike}
          onComments={openComments}
          onShare={() => {
            trackChapterShare();
            ui.openOverlay('share');
          }}
        />
        <ChapterEndAuthor story={story} colors={colors} />
      </View>
      {finished && (
        <>
          <View style={readerStyles.chapterNavEnd}>
            <Ionicons name="checkmark-circle" size={22} color={app.success} />
            <Text variant="label" color={colors.textSecondary}>{t('reader.storyFinished')}</Text>
          </View>
          <NextReadsSection finished={story} />
        </>
      )}
    </>
  );
}
