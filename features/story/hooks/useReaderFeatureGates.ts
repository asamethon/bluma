import { isInternalBuild } from '@/features/devtools/utils/internalBuild';
import { isSelectionMenuAvailable } from '@/modules/bluma-selection-menu';
import { useAppSelector } from '@/store/hooks';

const useDemo = () => useAppSelector(state => state.readerExtras.demo) && isInternalBuild;

/** Paragraf yorumları: bayrak (ya da iç build demo verisi) ve okurun "Paragraf yorumları" ayarı. */
export function useParagraphCommentsEnabled(): boolean {
  const demo = useDemo();
  const flag = useAppSelector(state => state.flags.values.paragraphComments);
  const wanted = useAppSelector(state => state.preferences.paragraphComments);
  return (flag || demo) && wanted;
}

/** Seçim menüsü (3.11): bayrak (ya da demo) ve native parça binary'de. Yoksa metin düz RN Text kalır. */
export function useSelectionMenuEnabled(): boolean {
  const demo = useDemo();
  const flag = useAppSelector(state => state.flags.values.selectionMenu);
  return (flag || demo) && isSelectionMenuAvailable;
}

/** Bölüm sonu (3.12): bayrak (ya da demo). Kapalıyken eski kapanış (beğeni + gezinme) kalır. */
export function useChapterEndEnabled(): boolean {
  const demo = useDemo();
  const flag = useAppSelector(state => state.flags.values.chapterEnd);
  return flag || demo;
}
