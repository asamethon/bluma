import { Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { FirstReadersSheet } from '@/features/premiere/components/FirstReadersSheet';
import { NextReadsSection } from '@/features/story/components/NextReadsSection';
import { useAppSelector } from '@/store/hooks';
import type { Story } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { ReaderExtras } from '../../../hooks/useReaderExtras';
import { useChapterPoll } from '../../../hooks/useChapterPoll';
import { useOpenChapterComments } from '../../../hooks/useOpenChapterComments';
import { trackChapterShare } from '../../../services/readerEvents';
import { readerStyles } from '../../../styles/readerStyles';
import type { ReaderChaptersState, ReaderColors, ReaderStoryState, ReaderUiState } from '../types';
import { ChapterEndActions } from './ChapterEndActions';
import { ChapterEndAuthor } from './ChapterEndAuthor';
import { ChapterEndNext } from './ChapterEndNext';
import { ChapterPollCard } from './ChapterPollCard';
import { PremiereChatEntry } from './PremiereChatEntry';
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
 * Bölüm sonu (PR 3.12, `chapterEnd` bayrağı): anket → sonraki bölüm kartı ya da
 * geri sayım (3.13) → beğen / yorum / paylaş (bölüm sayıları) → yazar ve takip →
 * prömiyerse sohbet girişi (`premiere` bayrağı). Önceki bölüm sessiz bir satırda.
 * Hikâye bittiyse en altta sıradaki okumalar.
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
  const premiere = useAppSelector(state => state.flags.values.premiere);
  const premiereStartsAt = extras.extras?.premiereStartsAt ?? null;
  const chapterTitle = chapters.chapters[index]?.title ?? null;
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
        <ChapterEndNext story={story} colors={colors} chapters={chapters} index={index} extras={extras} />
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
        {premiere && premiereStartsAt !== null && (
          <PremiereChatEntry
            colors={colors}
            startsAt={premiereStartsAt}
            storyId={story.id}
            storyTitle={story.title}
            chapterId={chapterId}
            chapterNumber={index + 1}
            chapterTitle={chapterTitle}
          />
        )}
      </View>
      {premiere && chapterId && premiereStartsAt !== null && (
        <FirstReadersSheet
          story={story}
          chapterId={chapterId}
          chapterNumber={index + 1}
          chapterTitle={chapterTitle}
          startsAt={premiereStartsAt}
          colors={colors}
        />
      )}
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
