import i18n from '@/i18n';
import { storyActions } from '@/store/storyStore';
import type { Story, StoryCategory } from '@/types';
import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { Alert } from 'react-native';
import { newChapter, openStory } from '../services/storyDraft';
import type { ChapterSchedule, StudioChapter } from '../utils/chapterContent';
import { insertChapter, withScheduledPublished } from '../utils/scheduledDraft';
import { useChapterAutosave } from './useChapterAutosave';
import { useChapterEditor } from './useChapterEditor';
import { useMediaInsert } from './useMediaInsert';
import { confirmChapterDelete } from './chapterDeleteFlow';
import { sameChapters } from '../services/chapterMetadata';

type DocumentState = {
  story: Story | null;
  chapters: StudioChapter[];
  publishedChapters: StudioChapter[];
  index: number;
  category: StoryCategory;
  isPublished: boolean;
  loading: boolean;
};

const INITIAL: DocumentState = {
  story: null,
  chapters: [],
  publishedChapters: [],
  index: 0,
  category: 'other',
  isPublished: false,
  loading: true,
};

/** Bölüm içeriği, otomatik kayıt ve zengin metin editörünü tek yerde tutar. */
export function useComposerDocument(storyId: string, chapterParam?: string) {
  const router = useRouter();
  const [state, patch] = useReducer(
    (current: DocumentState, next: Partial<DocumentState>) => ({ ...current, ...next }),
    INITIAL,
  );
  const { saveState, schedule, saveNow, retry } = useChapterAutosave(storyId);
  // Planlı bölüm (sonda, `schedule` işaretli) bugünkü yayına girmez; karşılaştırma taslakla.
  const hasUnpublishedChanges = useMemo(() => !state.isPublished
    || !sameChapters(state.chapters.filter(chapter => !chapter.schedule), state.publishedChapters),
  [state.chapters, state.isPublished, state.publishedChapters]);

  const commitChapters = (chapters: StudioChapter[], extra?: Partial<DocumentState>) => {
    patch({ chapters, ...extra });
    schedule(chapters);
  };

  const commitChaptersNow = (chapters: StudioChapter[], extra?: Partial<DocumentState>) => {
    patch({ chapters, ...extra });
    saveNow(chapters);
  };

  const editCurrent = (fields: Partial<StudioChapter>) =>
    commitChapters(state.chapters.map((chapter, i) => (i === state.index ? { ...chapter, ...fields } : chapter)));

  const editor = useChapterEditor((content: string) => editCurrent({ content }));
  const media = useMediaInsert(editor.insertSnippet);
  const loadEditor = editor.load;

  useEffect(() => {
    const lifecycle = { active: true };
    void openStory(storyId, chapterParam).then(opened => {
      if (!lifecycle.active) return;
      if (!opened) {
        Alert.alert(i18n.t('common.error'), i18n.t('story.notFound'));
        router.back();
        return;
      }
      patch({ ...opened, loading: false });
      loadEditor(opened.chapters[opened.index]?.content ?? '');
    }).catch(() => {
      if (!lifecycle.active) return;
      Alert.alert(i18n.t('studio.draftOpenFailedTitle'), i18n.t('studio.draftOpenFailedMessage'));
      router.back();
    });
    return () => {
      lifecycle.active = false;
    };
  }, [chapterParam, loadEditor, router, storyId]);

  // Bilgi ekranından dönüldüğünde başlık/kategori tazelenir.
  useFocusEffect(useCallback(() => {
    const lifecycle = { active: true };
    void storyActions.getStoryById(storyId).then(story => {
      if (lifecycle.active && story) patch({ story, category: story.category || 'other' });
    });
    return () => { lifecycle.active = false; };
  }, [storyId]));

  const goToChapter = (index: number, chapters = state.chapters) => {
    patch({ index });
    editor.load(chapters[index]?.content ?? '');
  };

  return {
    ...state,
    saveState,
    hasUnpublishedChanges,
    retrySave: retry,
    editor,
    media,
    markPublished: (chapters: StudioChapter[]) => {
      const published = chapters.filter(chapter => !chapter.schedule);
      // Yayın kimlik listesini yazdı; ekler (anket kilidi) yeniden okumadan bunu görür.
      const story = state.story && { ...state.story, chapterIds: published.map(chapter => chapter.id) };
      patch({ isPublished: true, publishedChapters: published, story });
    },
    /** Planlı bölüm sunucuda yayına girdi ("Şimdi yayınla"); diğer taslak değişiklikleri taslakta kalır. */
    markScheduledPublished: (chapterId: string) => {
      const next = withScheduledPublished(state.chapters, state.publishedChapters, chapterId,
        state.chapters[state.index]?.id);
      if (!next) return;
      const story = state.story && { ...state.story, chapterIds: next.published.map(chapter => chapter.id) };
      patch({ chapters: next.chapters, index: next.index, isPublished: true, publishedChapters: next.published, story });
    },
    /** Plan kuruldu/değişti (`schedule`) ya da kalktı (`null`); yazım servisler tarafından yapıldı. */
    markScheduled: (chapterId: string, schedule: ChapterSchedule | null) => patch({
      chapters: state.chapters.map(chapter => (chapter.id !== chapterId ? chapter
        : schedule ? { ...chapter, schedule } : { id: chapter.id, title: chapter.title, content: chapter.content })),
    }),
    setChapterTitle: (title: string) => editCurrent({ title }),
    switchTo: (index: number) => goToChapter(index),
    addChapter: () => {
      const added = insertChapter(state.chapters, newChapter(state.chapters.length + 1));
      commitChapters(added.chapters, { index: added.index });
      editor.load('');
    },
    deleteChapter: () => {
      const removed = state.chapters[state.index];
      if (!removed || state.chapters.length <= 1) {
        Alert.alert(i18n.t('studio.cannotDeleteTitle'), i18n.t('studio.cannotDeleteMessage'));
        return;
      }
      confirmChapterDelete({ storyId, chapter: removed, published: state.publishedChapters,
        onRemoved: wasPublished => {
          const chapters = state.chapters.filter(chapter => chapter.id !== removed.id);
          const index = Math.max(0, state.index - 1);
          // Yayından kalktı: yayın listesi ve kimlikler editörde de güncellenir.
          const published = state.publishedChapters.filter(chapter => chapter.id !== removed.id);
          const story = state.story && { ...state.story, chapterIds: published.map(chapter => chapter.id) };
          commitChaptersNow(chapters, wasPublished ? { index, publishedChapters: published, story } : { index });
          editor.load(chapters[index]?.content ?? '');
        } });
    },
  };
}
