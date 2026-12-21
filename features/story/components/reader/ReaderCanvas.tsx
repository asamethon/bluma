import { ContentMaxWidth, categoryColor, useTheme } from '@/constants/theme';
import { useChapterFinishSignal } from '@/features/premiere/hooks/useChapterFinishSignal';
import { useResponsive } from '@/hooks/useResponsive';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { hideSelectionMenu } from '@/store/slices/readerSelectionSlice';
import { READING_LINE_HEIGHT_MULTIPLIER } from '@/store/preferencesStore';
import type { Story } from '@/types';
import { Pressable, ScrollView, View } from 'react-native';
import { readerStyles as styles } from '../../styles/readerStyles';
import type { ReaderExtras } from '../../hooks/useReaderExtras';
import { useChapterEndEnabled } from '../../hooks/useReaderFeatureGates';
import { useReaderPageTap } from '../../hooks/useReaderPageTap';
import { useScrollRestore } from '../../hooks/useScrollRestore';
import { ChapterOfflineState } from './ChapterOfflineState';
import { ReaderBody } from './ReaderBody';
import { trackReaderViewport } from '../../services/readerViewport';
import { ReaderChapterHeader } from './ReaderChapterHeader';
import { ReaderChapterTail } from './ReaderChapterTail';
import { ReaderExtrasPreview } from './ReaderExtrasPreview';
import { ReaderStoryHeader } from './ReaderStoryHeader';
import { ChapterEnd } from './end/ChapterEnd';
import { ChapterSongCard } from './song/ChapterSongCard';
import { YouTubeMusicArea } from './song/youtube/YouTubeMusicArea';
import { MoodSuggestion } from './sound/MoodSuggestion';
import type { ReaderChaptersState, ReaderColors, ReaderStoryState, ReaderUiState } from './types';

type Props = {
  story: Story;
  colors: ReaderColors;
  isGuest: boolean;
  reader: ReaderStoryState;
  chapters: ReaderChaptersState;
  ui: ReaderUiState;
  extras: ReaderExtras;
};

/**
 * Kitabın sayfası. Metin akışı çubuklardan bağımsızdır: üst boşluk sabittir,
 * çubuklar gizlenince satırlar YERİNDEN OYNAMAZ — okuma yeri kaybolmaz.
 * YouTube oynatıcısı bölüm başında, şarkı kartının altında metinle kayar.
 */
export function ReaderCanvas({ story, colors: reading, isGuest, reader, chapters, ui, extras }: Props) {
  const { colors, fonts } = useTheme();
  const { width } = useResponsive();
  const readingFont = useAppSelector(state => state.preferences.readingFont);
  const lineSpacing = useAppSelector(state => state.preferences.readingLineSpacing);
  const fontSize = useAppSelector(state => state.preferences.readingFontSize);
  const index = reader.chapterIndex;
  const topSpace = ui.chromeHeight + 20;
  const dispatch = useAppDispatch();
  // Seçim varken sayfaya dokunmak çubukları değil seçimi kapatır (sistemdeki gibi).
  const pageTap = useReaderPageTap(ui.toggleChrome);
  const chapterEnd = useChapterEndEnabled() && !isGuest;
  const restore = useScrollRestore({
    scrollRef: ui.scrollRef,
    pending: reader.pendingScroll,
    chapterIndex: index,
    bodyReady: reader.chapterIdKnown && !reader.isChapterLoading && !reader.chapterUnavailable,
  });
  // Bölüm sonu görünür alana girince bitiş sinyali (prömiyer kapısı, İlk okurlar; PR 4.9).
  const finish = useChapterFinishSignal({
    storyId: story.id,
    chapterId: reader.chapterId ?? null,
    enabled: !isGuest && !reader.isChapterLoading && !reader.chapterUnavailable,
    offsetTop: topSpace,
  });

  return (
    <ScrollView
      ref={ui.scrollRef}
      style={styles.page}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.body,
        width > ContentMaxWidth.content && styles.wideBody,
        { paddingTop: topSpace },
      ]}
      onScroll={event => {
        ui.handleScroll(event);
        reader.saveScroll(event);
        finish.onScroll(event);
        trackReaderViewport(event.nativeEvent.contentOffset.y);
      }}
      scrollEventThrottle={32}
      onScrollBeginDrag={() => {
        restore.cancel();
        dispatch(hideSelectionMenu());
      }}
      onLayout={event => {
        // Yeni okuyucu sayfası bölüm başından başlar; kaldığı yere dönüş kaydırma olayıyla gelir.
        trackReaderViewport(0);
        restore.onLayout(event);
      }}
      onContentSizeChange={restore.onContentSizeChange}
    >
      <Pressable onTouchStart={pageTap.onTouchStart} onPress={pageTap.onPress} accessibilityLabel={story.title}>
        {index === 0 && <ReaderStoryHeader story={story} colors={reading} />}
        <ReaderChapterHeader
          colors={reading}
          index={index}
          total={chapters.total}
          title={chapters.chapters[index]?.title ?? null}
          minutes={reader.readerContent.readingMinutes}
          onOpenChapters={() => ui.openOverlay('chapters')}
        />
        <ChapterSongCard
          colors={reading}
          song={extras.extras?.song ?? null}
          storyId={story.id}
          chapterKey={extras.chapterKey}
          onOpen={ui.openOverlay}
        />
        <YouTubeMusicArea
          colors={reading}
          song={extras.extras?.song ?? null}
          onFrame={(y, height) => ui.setPlayerFrame(topSpace + y, height)}
        />
        <MoodSuggestion colors={reading} chapterKey={extras.chapterKey} mood={extras.extras?.mood ?? null} />
        <ReaderExtrasPreview data={extras} colors={reading} />
        {reader.chapterUnavailable ? (
          <ChapterOfflineState storyId={story.id} colors={reading} onRetry={reader.retryChapter} />
        ) : <ReaderBody
          storyId={story.id}
          chapterIndex={index}
          paragraphs={reader.readerContent.paragraphs}
          firstTextIndex={reader.readerContent.firstTextIndex}
          fontSize={fontSize}
          lineHeightMultiplier={READING_LINE_HEIGHT_MULTIPLIER[lineSpacing]}
          readingFontFamily={readingFont === 'sans' ? fonts.sansRegular : fonts.serifRegular}
          accentColor={categoryColor(story.category, colors.primary)}
          colors={reading}
          loading={reader.isChapterLoading}
          stats={extras.stats}
          onOpenParagraph={ui.openParagraph}
          focusParagraph={ui.focusParagraph}
          onFocusLayout={ui.focusLayout}
        />}
        {reader.chapterUnavailable ? null : chapterEnd ? (
          <View onLayout={finish.onEndLayout}>
            <ChapterEnd story={story} colors={reading} reader={reader} chapters={chapters} ui={ui} extras={extras} />
          </View>
        ) : (
          <ReaderChapterTail
            story={story}
            colors={reading}
            guest={isGuest}
            totalChapters={chapters.total}
            isLast={!chapters.hasNext}
            previousTitle={chapters.hasPrevious ? chapters.titleOf(index - 1) : null}
            nextTitle={chapters.hasNext ? chapters.titleOf(index + 1) : null}
            chapterLike={reader.chapterLike}
            onToggleLike={reader.toggleChapterLike}
            onPrevious={() => chapters.goTo(index - 1)}
            onNext={() => chapters.goTo(index + 1)}
          />
        )}
      </Pressable>
      <View style={styles.canvasFooter} />
    </ScrollView>
  );
}
