import { useGuestGate } from '@/contexts/GuestContext';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearReaderSelection, type ReaderSelection } from '@/store/slices/readerSelectionSlice';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { trackSelectionAction } from '../services/readerEvents';
import type { ParagraphTarget } from '../utils/paragraphComments';
import { quoteText, selectionCommentTarget, type SelectionActionKey } from '../utils/readerSelection';
import { useParagraphCommentsEnabled } from './useReaderFeatureGates';

type Params = {
  storyId: string;
  storyTitle: string;
  /** Bölümün kalıcı kimliği; yoksa (eski hikâye) yorum ve bölüm bağı olmaz. */
  chapterId: string | null;
  chapterIndex: number;
  onComment: (target: ParagraphTarget) => void;
};

const TITLE_KEYS: Record<SelectionActionKey, string> = {
  share_feed: 'reader.selection.shareFeed',
  comment: 'reader.selection.comment',
  copy: 'reader.selection.copy',
};

/**
 * Seçim menüsünün maddeleri ve işleri (v4 3.11). Akış'ta paylaş: Akış açıksa,
 * bölüme bağlı taslak + alıntı. Yorum yaz: paragraf yorumları açık ve satır
 * çapalanabiliyorsa. Kopyala: her zaman. Her işten sonra seçim kapanır.
 */
export function useReaderSelectionActions({ storyId, storyTitle, chapterId, chapterIndex, onComment }: Params) {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { requireAuth } = useGuestGate();
  const feed = useAppSelector(state => state.flags.values.feed);
  const comments = useParagraphCommentsEnabled();

  const available = (selection: ReaderSelection): SelectionActionKey[] => [
    ...(feed ? ['share_feed' as const] : []),
    ...(comments && chapterId && selection.anchor ? ['comment' as const] : []),
    'copy',
  ];

  const run = (key: SelectionActionKey, selection: ReaderSelection) => {
    trackSelectionAction(key);
    dispatch(clearReaderSelection());
    if (key === 'copy') {
      void Clipboard.setStringAsync(selection.text);
      return;
    }
    if (key === 'comment') {
      const target = selectionCommentTarget(selection);
      if (target && requireAuth('comment')) onComment({ ...target, source: 'selection' });
      return;
    }
    if (!requireAuth('feed')) return;
    const chapter = chapterId ? { chapterId, chapterNumber: String(chapterIndex + 1), storyTitle } : {};
    router.push({ pathname: '/post/compose', params: { quoteText: quoteText(selection.text), quoteStory: storyId, ...chapter } });
  };

  return {
    actionsFor: (selection: ReaderSelection) =>
      available(selection).map(key => ({ key, title: t(TITLE_KEYS[key]) })),
    run,
  };
}
