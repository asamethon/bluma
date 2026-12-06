import { useRef } from 'react';
import { captureSize } from '@/utils/captureSize';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { SHARE_IMAGE } from '../components/share/WrappedShareImage';

/** Ekran dışı görselin tutamacı ve 1080×1920 PNG çekimi. */
export function useWrappedCapture() {
  const ref = useRef<View>(null);
  const capture = () => captureRef(ref, {
    format: 'png',
    result: 'tmpfile',
    ...captureSize({ width: SHARE_IMAGE.exportWidth, height: SHARE_IMAGE.exportHeight }),
  });
  return { ref, capture };
}

/** Yeni hedef çizilsin diye iki kare bekler. */
export const nextFrames = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
