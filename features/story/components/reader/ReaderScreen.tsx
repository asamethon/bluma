import { ProgressBar } from '@/components/ui';
import { alpha, useTheme } from '@/constants/theme';
import { usePremiereLive } from '@/features/premiere/hooks/usePremiereLive';
import { useReaderPresence } from '@/features/presence/hooks/useReaderPresence';
import { useAppSelector } from '@/store/hooks';
import { getReadingAccent, getReadingPalette } from '@/store/preferencesStore';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Animated, StatusBar, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReaderChapters } from '../../hooks/useReaderChapters';
import { useAppleMusicSession } from '../../hooks/useAppleMusicSession';
import { useReaderAudioLifecycle } from '../../hooks/useReaderAudioLifecycle';
import { useReaderExtras } from '../../hooks/useReaderExtras';
import { useReaderStory } from '../../hooks/useReaderStory';
import { useReaderUi } from '../../hooks/useReaderUi';
import { useParagraphDeepLink } from '../../hooks/useParagraphDeepLink';
import { useReaderCommentCount } from '../../hooks/useReaderCommentCount';
import { trackChapterEndNext, trackSoundPanelOpen } from '../../services/readerEvents';
import { readerStyles as styles } from '../../styles/readerStyles';
import { ReaderBottomBar } from './ReaderBottomBar';
import { ReaderCanvas } from './ReaderCanvas';
import { useReaderGuard } from './ReaderGuard';
import { ReaderSelectionMenu } from './ReaderSelectionMenu';
import { ReaderSheets } from './ReaderSheets';
import { ReaderTopBar } from './ReaderTopBar';

/** `paragraph` + `commentId`: paragraf yorumu bildiriminden geliş (satıra kay, sayfayı aç). */
type Props = { storyId: string; requestedChapter?: string; paragraph?: string; commentId?: string };

export function ReaderScreen({ storyId, requestedChapter, paragraph, commentId }: Props) {
  const router = useRouter();
  const { colors, scheme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const currentUserId = useAppSelector(state => state.auth.user?.id);
  const isGuest = useAppSelector(state => state.auth.isGuest);
  const readingTheme = useAppSelector(state => state.preferences.readingTheme);
  const reader = useReaderStory({ storyId, requestedChapter, isGuest });
  const ui = useReaderUi(insets.top);
  const chapters = useReaderChapters({
    story: reader.story,
    legacyCount: reader.legacyChapters.length,
    chapterIndex: reader.chapterIndex,
    isGuest,
    selectChapter: reader.selectChapter,
    onNavigated: ui.scrollToTop,
  });

  const extras = useReaderExtras({
    story: reader.story,
    chapterId: reader.chapterId,
    chapterIndex: reader.chapterIndex,
    stats: reader.chapterStats,
    paragraphs: reader.readerContent.paragraphs,
  });

  useParagraphDeepLink({
    storyId,
    link: { anchor: paragraph, chapter: requestedChapter, commentId },
    chapterIndex: reader.chapterIndex,
    chapterId: reader.chapterId,
    chapterIdKnown: reader.chapterIdKnown,
    loading: reader.isChapterLoading,
    paragraphs: reader.readerContent.paragraphs,
    stats: extras.stats,
    openParagraph: ui.openParagraph,
    focusOn: ui.focusOn,
  });
  const premiereLive = usePremiereLive(extras.extras?.premiereStartsAt ?? null);
  const commentCount = useReaderCommentCount(reader.story, reader.readerContent.paragraphs, extras.stats);
  useReaderAudioLifecycle(storyId);
  useReaderPresence(storyId, reader.story?.authorId);
  useAppleMusicSession();

  const guard = useReaderGuard(reader.story, reader.isLoading, insets.top);
  if (guard.blocked) return guard.blocked;
  const story = guard.story;

  const darkReading = readingTheme === 'dark' || readingTheme === 'black'
    || (readingTheme === 'light' && scheme === 'dark');
  const reading = {
    ...(getReadingPalette(readingTheme) || colors),
    ...getReadingAccent(readingTheme, scheme === 'dark' ? 'dark' : 'light'),
  };
  // Konum üst çubukta, süre bölüm künyesinde durur — ikisi birden tekrar olurdu.
  const chapterLabel = isGuest
    ? t('reader.previewChapter1')
    : chapters.total > 1
      ? `${t('story.chapterN', { number: reader.chapterIndex + 1 })} / ${chapters.total}`
      : t('time.minutesShort', { count: reader.readerContent.readingMinutes });
  const chapterMark = premiereLive ? `${chapterLabel} · ${t('reader.premiere.marker')}` : chapterLabel;

  return (
    <View style={[styles.page, { backgroundColor: reading.background }]}>
      <StatusBar barStyle={darkReading ? 'light-content' : 'dark-content'} />
      <ReaderCanvas
        story={story}
        colors={reading}
        isGuest={isGuest}
        reader={reader}
        chapters={chapters}
        ui={ui}
        extras={extras}
      />
      <ReaderTopBar
        story={story}
        colors={reading}
        safeTop={insets.top}
        height={ui.chromeHeight}
        animation={ui.chromeAnimation}
        visible={ui.chromeVisible}
        chapterLabel={chapterMark}
        glassScheme={darkReading ? 'dark' : 'light'}
        currentUserId={currentUserId}
        onBack={router.back}
        onOpenChapters={() => ui.openOverlay('chapters')}
        onOpenSound={() => {
          trackSoundPanelOpen('top_bar');
          ui.openOverlay('sound');
        }}
        onOpenSettings={() => ui.openOverlay('settings')}
        onOpenList={() => ui.openOverlay('list')}
        onReport={() => ui.openOverlay('report')}
      />
      <ReaderBottomBar
        story={story}
        commentCount={commentCount}
        colors={reading}
        animation={ui.chromeAnimation}
        visible={ui.chromeVisible}
        safeBottom={insets.bottom}
        guest={isGuest}
        chapterIndex={reader.chapterIndex}
        chapterId={reader.chapterId}
        hasNext={chapters.hasNext}
        nextChapter={extras.nextChapter}
        demo={extras.demo}
        onNext={() => {
          trackChapterEndNext('bottom_bar');
          chapters.goTo(reader.chapterIndex + 1);
        }}
        onShare={() => ui.openOverlay('share')}
        onOpenSound={() => ui.openOverlay('sound')}
        youtubeOffscreen={ui.youtubeOffscreen}
        onShowPlayer={ui.scrollToPlayer}
      />
      {/* Okuma rayı çubuklardan bağımsız: metne dalmışken de ilerleme görünür. */}
      <ProgressBar
        value={ui.progress.interpolate({
          inputRange: [0, 1], outputRange: ['0%', '100%'],
        }) as Animated.AnimatedInterpolation<string>}
        color={alpha(reading.text, 0.45)}
        track="transparent"
        height={2}
        style={styles.progressRail}
      />
      <ReaderSelectionMenu
        storyId={story.id}
        storyTitle={story.title}
        chapterId={reader.chapterId ?? null}
        chapterIndex={reader.chapterIndex}
        colors={reading}
        onComment={ui.openParagraph}
      />
      <ReaderSheets
        story={story}
        colors={reading}
        chapters={chapters.chapters}
        chapterIndex={reader.chapterIndex}
        mood={extras.extras?.mood ?? null}
        song={extras.extras?.song ?? null}
        chapterKey={extras.chapterKey}
        chapterId={reader.chapterId ?? null}
        paragraph={ui.paragraph}
        onCloseParagraph={ui.closeParagraph}
        overlay={ui.overlay}
        onClose={ui.closeOverlay}
        onOpen={ui.openOverlay}
        onSelectChapter={chapters.goTo}
      />
    </View>
  );
}
