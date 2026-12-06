import { useRef } from 'react';
import { PixelRatio, Platform, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { SHARE_IMAGE } from '../components/share/WrappedShareImage';

/**
 * iOS'ta view-shot width/height'ı nokta sayar ve ekran ölçeğiyle çarpar (3x
 * cihazda 1080 → 3240 piksel, ~1,6 MB); Android'de doğrudan pikseldir.
 */
const exportScale = Platform.OS === 'ios' ? PixelRatio.get() : 1;

/** Ekran dışı görselin tutamacı ve 1080×1920 PNG çekimi. */
export function useWrappedCapture() {
  const ref = useRef<View>(null);
  const capture = () => captureRef(ref, {
    format: 'png',
    result: 'tmpfile',
    width: SHARE_IMAGE.exportWidth / exportScale,
    height: SHARE_IMAGE.exportHeight / exportScale,
  });
  return { ref, capture };
}

/** Yeni hedef çizilsin diye iki kare bekler. */
export const nextFrames = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
