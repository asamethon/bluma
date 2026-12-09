import type { RootState } from '@/store';
import { useAppDispatch } from '@/store/hooks';
import { clearReaderSelection, pageTapEffect, pageTouchStarted, type TouchPoint } from '@/store/slices/readerSelectionSlice';
import type { GestureResponderEvent } from 'react-native';
import { useStore } from 'react-redux';

const point = ({ nativeEvent: e }: GestureResponderEvent): TouchPoint => ({ x: e.pageX, y: e.pageY, t: e.timestamp });

/**
 * Okuyucu sayfasına dokunuş (v4 3.11.1): seçim varken seçimi kapatır, yoksa
 * çubukları açıp kapar. Durum dokunuş anında okunur; seçime abone olunmaz, bu
 * yüzden seçim başlayınca sayfa ve satırlar yeniden çizilmez.
 */
export function useReaderPageTap(toggleChrome: () => void) {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  return {
    // onPressIn değil: Pressable basışı gecikmeli başlatabilir; dokunuş başı hemen işaretlenir.
    onTouchStart: (event: GestureResponderEvent) => dispatch(pageTouchStarted(point(event))),
    onPress: (event: GestureResponderEvent) => {
      const effect = pageTapEffect(store.getState().readerSelection, point(event));
      if (effect === 'clear') dispatch(clearReaderSelection());
      else if (effect === 'chrome') toggleChrome();
    },
  };
}
