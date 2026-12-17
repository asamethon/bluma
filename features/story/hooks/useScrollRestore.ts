import { useCallback, useRef, type RefObject } from 'react';
import { Dimensions, type LayoutChangeEvent, type ScrollView } from 'react-native';
import { restoreOffset, type PendingScroll } from '../utils/scrollRestore';

type Params = {
  scrollRef: RefObject<ScrollView | null>;
  pending: RefObject<PendingScroll | null>;
  chapterIndex: number;
  /** Ekrandaki metin `chapterIndex`'in metni mi (önceki bölümün metni değil)? */
  bodyReady: boolean;
};

/**
 * Kaldığı yere dönüş. Kayıtlı oran yalnız HEDEF bölümün metni yerleşince
 * uygulanır: eskiden ilk boyut değişiminde (önceki bölümün ya da yer tutucunun
 * yüksekliğiyle) uygulanıp tüketiliyordu, okur bölüm başında kalıyordu.
 * Oran kaydedilirken kaydırılabilir yükseklikle (içerik − görünür alan)
 * hesaplanır; burada da aynısı kullanılır. Okur bu arada kendisi kaydırmaya
 * başladıysa dönüş iptal olur: parmağının altındaki sayfa zıplamaz.
 */
export function useScrollRestore({ scrollRef, pending, chapterIndex, bodyReady }: Params) {
  // Görünür alanın yüksekliği — imperative ölçüm, render girdisi değil.
  const viewport = useRef(0);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    viewport.current = event.nativeEvent.layout.height;
  }, []);

  const onContentSizeChange = (_width: number, height: number) => {
    const y = restoreOffset(pending.current, {
      chapterIndex,
      bodyReady,
      contentHeight: height,
      // Kaydırma görünümü henüz ölçülmediyse pencere yüksekliği iyi bir yaklaşık.
      viewportHeight: viewport.current || Dimensions.get('window').height,
    });
    if (y === null) return;
    pending.current = null;
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y, animated: false }));
  };

  const cancel = useCallback(() => {
    pending.current = null;
  }, [pending]);

  return { onLayout, onContentSizeChange, cancel };
}
