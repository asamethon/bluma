import { readParams } from '@/features/discovery/services/feedEvents';
import { useChapterContent } from './useChapterContent';
import { useChapterLike } from './useChapterLike';
import { useReadingReviewMoments } from '@/features/review/hooks/useReadingReviewMoments';
import { readingProgressActions } from '@/features/story/services/readingProgress';
import { storyActions } from '@/store/storyStore';
import { useAppSelector } from '@/store/hooks';
import type { Story } from '@/types';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { chapterIndexOf, resolveChapterId } from '../utils/chapterIdentity';
import { resumePlan, type PendingScroll } from '../utils/scrollRestore';
import { asText } from '../utils/readerSafeText';
import { buildReaderParagraphs, estimateReadingMinutes, splitStoryChapters } from '../utils/readerContent';

type Params = {
  storyId: string;
  requestedChapter?: string;
  isGuest: boolean;
};

const parseInitialChapter = (value: string | undefined, isGuest: boolean) => (
  isGuest ? 0 : Math.max(0, Number.parseInt(value || '0', 10) || 0)
);

export function useReaderStory({ storyId, requestedChapter, isGuest }: Params) {
  const liveStory = useAppSelector(state => state.story.currentStory);
  const [loadedStory, setLoadedStory] = useState<Story | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [chapterIndex, setChapterIndex] = useState(() => parseInitialChapter(requestedChapter, isGuest));
  // Kaldığı yere dönüş: hangi bölümün hangi oranına (bkz. useScrollRestore).
  const pendingScroll = useRef<PendingScroll | null>(null);
  const lastScrollSave = useRef(0);
  const resumedStoryId = useRef<string | null>(null);
  const story = liveStory?.id === storyId ? liveStory : loadedStory;
  const trackReviewMoment = useReadingReviewMoments({
    storyId,
    chapterCount: story?.chapterTitles?.length || story?.chaptersCount || 1,
    enabled: !isGuest,
  });
  const { body: chapterBody, bodyIndex, unavailable: chapterUnavailable, resetCache: resetChapterCache, retry: retryChapter } = useChapterContent({
    storyId,
    chapterIndex,
    enabled: !!story?.chaptersInSubcollection,
  });
  // Bölümün kalıcı kimliği metinden türetilir (bkz. utils/chapterIdentity).
  // undefined: metin henüz yok; null: kimlik bilinmiyor, sıra numarası kullanılır.
  const chapterId = !story?.chaptersInSubcollection
    ? null
    : chapterBody === null || bodyIndex !== chapterIndex ? undefined : resolveChapterId(story, chapterIndex, chapterBody);
  const { like: chapterLike, setLike: setChapterLike, stats: chapterStats } = useChapterLike({
    storyId,
    chapterIndex,
    chapterId,
    enabled: !!story?.chaptersInSubcollection && !isGuest,
  });

  useEffect(() => {
    const lifecycle = { active: true };
    setIsLoading(true);
    setLoadedStory(null);
    resetChapterCache();
    resumedStoryId.current = null;
    const unsubscribe = storyActions.setupStoryDetailListener(storyId);
    void storyActions.getStoryWithOfflineFallback(storyId).then(value => {
      if (lifecycle.active && value) setLoadedStory(value);
    }).finally(() => {
      if (lifecycle.active) setIsLoading(false);
    });
    void storyActions.incrementStoryViews(storyId);
    void logEvent(getAnalytics(), 'story_read', readParams(storyId));
    return () => {
      lifecycle.active = false;
      unsubscribe?.();
    };
  }, [resetChapterCache, storyId]);

  useEffect(() => {
    if (isGuest || !story || resumedStoryId.current === storyId) return;
    resumedStoryId.current = storyId;
    const requested = requestedChapter ? parseInitialChapter(requestedChapter, isGuest) : null;
    void readingProgressActions.getReadingProgress(storyId).then(saved => {
      const maximum = (story.chapterTitles?.length || story.chaptersCount || 1) - 1;
      // Kimlikle kaydedilmişse bugünkü sırası bulunur (araya bölüm silinmiş olabilir).
      const byId = chapterIndexOf(story, saved?.chapterId ?? undefined);
      const savedIndex = byId ?? (typeof saved?.chapterIndex === 'number'
        ? Math.max(0, Math.min(saved.chapterIndex, maximum))
        : null);
      // ?chapter= ile gelindiyse bölüm zaten o; kayıt aynı bölümdeyse oranı da uygulanır.
      const plan = resumePlan(saved, savedIndex, requested);
      if (!plan) return;
      if (requested === null) setChapterIndex(plan.chapterIndex);
      if (plan.pending) pendingScroll.current = plan.pending;
    });
  }, [isGuest, requestedChapter, story, storyId]);

  const legacyChapters = useMemo(() => (
    !story || story.chaptersInSubcollection
      ? []
      : splitStoryChapters(asText(story.content), story.chapterTitles?.length || story.chaptersCount)
  ), [story]);
  // Bölüm alt koleksiyondan geliyorsa metin gelene kadar `null` durur; bu,
  // "içerik yok" ile "henüz yüklenmedi" ayrımını korur.
  const isChapterLoading = !!story?.chaptersInSubcollection && chapterBody === null && !chapterUnavailable;
  const content = story?.chaptersInSubcollection
    ? chapterBody ?? ''
    : legacyChapters[chapterIndex] || asText(story?.content);
  const readerContent = useMemo(() => ({
    ...buildReaderParagraphs(content, isGuest),
    readingMinutes: estimateReadingMinutes(content),
  }), [content, isGuest]);

  const selectChapter = useCallback((nextIndex: number) => {
    setChapterIndex(nextIndex);
    if (!isGuest) void readingProgressActions.saveReadingProgress(storyId, nextIndex, 0);
    void logEvent(getAnalytics(), 'chapter_read', { ...readParams(storyId), chapter_index: nextIndex });
  }, [isGuest, storyId]);

  const saveScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (isGuest || Date.now() - lastScrollSave.current < 2000) return;
    lastScrollSave.current = Date.now();
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const scrollable = contentSize.height - layoutMeasurement.height;
    const ratio = scrollable > 0 ? Math.max(0, Math.min(1, contentOffset.y / scrollable)) : 0;
    void readingProgressActions.saveReadingProgress(storyId, chapterIndex, ratio, chapterId ?? null);
    trackReviewMoment(chapterIndex, ratio);
  }, [chapterId, chapterIndex, isGuest, storyId, trackReviewMoment]);

  const toggleChapterLike = useCallback(() => {
    if (!chapterLike) return;
    const previous = chapterLike;
    setChapterLike({ liked: !previous.liked, count: Math.max(0, previous.count + (previous.liked ? -1 : 1)) });
    void storyActions.toggleChapterLike(storyId, chapterIndex, chapterId ?? null, previous.liked).then(result => {
      if (!result.success) setChapterLike(previous);
    });
  }, [chapterId, chapterIndex, chapterLike, setChapterLike, storyId]);

  return {
    chapterBody: content,
    chapterId: chapterId ?? null,
    /** Kimlik çözüldü mü (hikâye ve bölüm metni geldi); null kimlik de bir sonuçtur. */
    chapterIdKnown: !!story && chapterId !== undefined,
    chapterIndex,
    chapterLike,
    chapterStats,
    isChapterLoading,
    /** İnternetsiz, hiç açılmamış bölüm: boş sayfa yerine durum ekranı. */
    chapterUnavailable,
    retryChapter,
    isLoading,
    legacyChapters,
    pendingScroll,
    readerContent,
    saveScroll,
    selectChapter,
    story,
    toggleChapterLike,
  };
}
