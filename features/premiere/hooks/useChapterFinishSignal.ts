import { useCallback, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { signalChapterFinish } from '../services/chapterFinish';

type Params = {
  storyId: string;
  chapterId: string | null;
  /** Girişli, bölüm metni yüklü ve okunabilir. */
  enabled: boolean;
  /** Bölüm sonunun ScrollView içeriğindeki üst boşluğu (kanvasın üst payı). */
  offsetTop: number;
};

/**
 * Bitiş sinyali (§4): bölüm sonu (ChapterEnd) görünür alana girince bölüm başına
 * bir kez `finish`. Bölüm sonunun konumu yerleşimden ölçülür; kaydırma olmadan
 * (bölüm yüklenirken, yeni bölüme geçişte) sinyal gitmez.
 */
export function useChapterFinishSignal({ storyId, chapterId, enabled, offsetTop }: Params) {
  const [endY, setEndY] = useState<number | null>(null);

  const onEndLayout = useCallback((event: LayoutChangeEvent) => {
    setEndY(offsetTop + event.nativeEvent.layout.y);
  }, [offsetTop]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!enabled || !chapterId || endY === null) return;
    const { contentOffset, layoutMeasurement } = event.nativeEvent;
    if (contentOffset.y > 0 && contentOffset.y + layoutMeasurement.height >= endY) {
      signalChapterFinish(storyId, chapterId);
    }
  }, [chapterId, enabled, endY, storyId]);

  return { onScroll, onEndLayout };
}
