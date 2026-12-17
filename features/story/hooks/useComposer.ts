import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useReducer } from 'react';
import { imprintNumber } from '../utils/scheduledDraft';
import { charCount, readingMinutes, wordCount } from '../utils/textStats';
import { useChapterAttachments } from './useChapterAttachments';
import { useComposerDocument } from './useComposerDocument';
import { useComposerPublish } from './useComposerPublish';

type Panels = { focus: boolean; sheet: boolean; preview: boolean };
const CLOSED: Panels = { focus: false, sheet: false, preview: false };

/** Editör ekranının tek giriş noktası: belge + yayın + panel durumları. */
export function useComposer(id: string, chParam?: string) {
  const router = useRouter();
  const doc = useComposerDocument(id, chParam);
  const [panels, setPanels] = useReducer(
    (current: Panels, next: Partial<Panels>) => ({ ...current, ...next }),
    CLOSED,
  );

  const cur = doc.chapters[doc.index];
  const attachments = useChapterAttachments({
    storyId: id,
    chapterIds: doc.story?.chapterIds,
    storyPublished: doc.isPublished,
    chapterId: cur?.id,
    chapterWasPublished: !!cur && doc.publishedChapters.some(chapter => chapter.id === cur.id),
  });

  const { publish, publishing, sheet: publishSheet } = useComposerPublish({
    storyId: id,
    story: doc.story,
    chapters: doc.chapters,
    current: cur,
    category: doc.category,
    isPublished: doc.isPublished,
    attachments: attachments.visible ? attachments.count : 0,
    onPublished: doc.markPublished,
    onScheduledPublished: doc.markScheduledPublished,
    onScheduled: doc.markScheduled,
  });

  const { editor } = doc;
  return {
    story: doc.story,
    loading: doc.loading,
    chapters: doc.chapters,
    index: doc.index,
    /** Yayın künyesindeki "N. Bölüm" (planlı bölümde yayındakilerin arkası). */
    number: imprintNumber(doc.chapters, doc.index, doc.publishedChapters, publishSheet.schedule.tab === 'schedule'),
    cur,
    isPublished: doc.isPublished,
    hasUnpublishedChanges: doc.hasUnpublishedChanges,
    retrySave: doc.retrySave,
    saveState: doc.saveState,
    setChapterTitle: doc.setChapterTitle,
    switchTo: (index: number) => { doc.switchTo(index); setPanels({ sheet: false }); },
    addChapter: () => { doc.addChapter(); setPanels({ sheet: false }); },
    deleteChapter: doc.deleteChapter,
    publish,
    publishing,
    publishSheet,

    ...panels,
    toggleFocus: () => setPanels({ focus: !panels.focus }),
    setSheet: (sheet: boolean) => setPanels({ sheet }),
    setPreview: (preview: boolean) => setPanels({ preview }),

    media: doc.media,
    attachments,
    words: wordCount(editor.display),
    chars: charCount(editor.display),
    readMin: readingMinutes(editor.display),
    bodyDisplay: editor.display,
    bodyRanges: editor.ranges,
    italicMode: editor.italicMode,
    bulletMode: editor.bulletMode,
    forcedSel: editor.forcedSel,
    onChangeBody: editor.onChangeText,
    onBodySelectionChange: editor.onSelectionChange,
    toggleItalic: editor.toggleItalic,
    toggleBullet: editor.toggleBullet,
    insertAtCursor: editor.insertSnippet,
    editInfo: () => router.push(`/story/edit/${id}`),
    back: () => router.back(),
  };
}

/** Editör ekranının bileşenlerine geçirilen model. */
export type ComposerModel = ReturnType<typeof useComposer>;
