import { useWindowDimensions } from 'react-native';
import { Easing, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Tasarım çerçevesi (design-refs/wrapped-dayanisma): 440×956, üst güvenli alan
 * 62, alt 34; üst şerit (ilerleme + başlık) 122'de biter. Şerit ölçeklenmez
 * (WrappedChrome sabit), altındaki her şey `sv` ile, yazı `sw` ile ölçeklenir.
 */
export const DESIGN = { width: 440, chromeBottom: 122, homeBottom: 34, height: 956 } as const;
const CHROME = 60;
const USABLE = DESIGN.height - DESIGN.chromeBottom - DESIGN.homeBottom;

export interface NoteFrame {
  width: number;
  /** Yazı ve metin genişliği ölçeği (diğer kartlarla aynı: genişlik / 440). */
  sw: number;
  /** Çizim ve dikey konum ölçeği: kısa ekranda (SE) yükseklik belirler. */
  sv: number;
  /** Tasarımdaki üstten y → ekranda üstten y. */
  top: (designY: number) => number;
  /** Tasarımdaki alt kenardan uzaklık → ekranda alt kenardan uzaklık. */
  bottom: (designBottom: number) => number;
  /** Tasarımdaki x (440 çerçevede) → ekranda x, yatayda ortalı. */
  x: (designX: number) => number;
}

export function useNoteFrame(): NoteFrame {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sw = Math.min(1, width / DESIGN.width);
  const sv = Math.min(sw, (height - insets.top - CHROME - insets.bottom) / USABLE);
  return {
    width,
    sw,
    sv,
    top: designY => insets.top + CHROME + (designY - DESIGN.chromeBottom) * sv,
    bottom: designBottom => insets.bottom + (designBottom - DESIGN.homeBottom) * sv,
    x: designX => width / 2 + (designX - DESIGN.width / 2) * sv,
  };
}

/** Tek ilerleme değeri ms cinsinden 0 → NOTE_TIMELINE_MS akar; her parça buradan türer. */
export const NOTE_TIMELINE_MS = 1400;

export const easeOut = Easing.bezierFn(0, 0, 0.58, 1);
/** Uçurtma süzülmesi: cubic-bezier(.2,.7,.2,1). */
export const glide = Easing.bezierFn(0.2, 0.7, 0.2, 1);
const linear = (t: number) => {
  'worklet';
  return t;
};

/** [delay, delay+duration] aralığında 0→1 (easing'li); dışında 0 ya da 1. */
export function phase(time: SharedValue<number>, delay: number, duration: number, ease: (t: number) => number = linear) {
  'worklet';
  const t = Math.min(1, Math.max(0, (time.value - delay) / duration));
  return ease(t);
}

/** Tasarım renkleri: kırmızı ve yeşil yalnız çizimde, metinde asla. */
export const NOTE_COLORS = { red: '#CE1126', green: '#007A3D', white: '#FFFFFF', seed: '#121116', ground: '#121116', horizon: '#E7B85C' } as const;
