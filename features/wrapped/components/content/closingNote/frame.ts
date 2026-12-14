import { useWindowDimensions } from 'react-native';
import { Easing, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WrappedNoteStyle } from '../../../types';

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

/**
 * Paylaşım görseli (432×768 mantıksal, ×2,5 = 1080×1920) için sabit çerçeve.
 * Tasarımın 122–922 dikey aralığı 160–600'e oturur: Instagram'ın kapattığı
 * üst/alt 100 pt (250 px) ve görselin logo/imza satırları (118, 618) dışarıda kalır.
 */
const SHARE = { width: 432, top: 160, bottom: 168, sv: 0.6, sw: 0.78 } as const;
export const SHARE_NOTE_FRAME: NoteFrame = {
  width: SHARE.width,
  sw: SHARE.sw,
  sv: SHARE.sv,
  top: designY => SHARE.top + (designY - DESIGN.chromeBottom) * SHARE.sv,
  bottom: designBottom => SHARE.bottom + (designBottom - DESIGN.homeBottom) * SHARE.sv,
  x: designX => SHARE.width / 2 + (designX - DESIGN.width / 2) * SHARE.sv,
};

/**
 * Metin alanı, tasarım çerçevesinde (üstten y, alttan uzaklık). Tam metinde
 * kalan alanda ortalı; en uzun düzende çizim küçülür, metin yukarıdan başlar
 * (Tatreez'de bantlar sabit, metin yine ortalı).
 */
export const NOTE_REGIONS: Record<WrappedNoteStyle, { full: NoteRegion; compact: NoteRegion }> = {
  tatreez: { full: { top: 270, bottom: 180, center: true }, compact: { top: 270, bottom: 180, center: true } },
  karpuz: { full: { top: 384, bottom: 72, center: true }, compact: { top: 296, bottom: 72, center: false } },
  ucurtma: { full: { top: 556, bottom: 60, center: true }, compact: { top: 416, bottom: 60, center: false } },
};
export interface NoteRegion { top: number; bottom: number; center: boolean }

/** Tek ilerleme değeri ms cinsinden 0 → NOTE_TIMELINE_MS akar; her parça buradan türer. */
export const NOTE_TIMELINE_MS = 1400;

export const easeOut = Easing.bezierFn(0, 0, 0.58, 1);
/** Uçurtma süzülmesi: cubic-bezier(.2,.7,.2,1). */
export const glide = Easing.bezierFn(0.2, 0.7, 0.2, 1);
/** [delay, delay+duration] aralığında 0→1 (easing'li); dışında 0 ya da 1. */
export function phase(time: SharedValue<number>, delay: number, duration: number, ease?: (t: number) => number) {
  'worklet';
  const t = Math.min(1, Math.max(0, (time.value - delay) / duration));
  return ease ? ease(t) : t;
}

/** Tasarım renkleri: kırmızı ve yeşil yalnız çizimde, metinde asla. */
export const NOTE_COLORS = { red: '#CE1126', green: '#007A3D', white: '#FFFFFF', seed: '#121116', ground: '#121116', horizon: '#E7B85C' } as const;
