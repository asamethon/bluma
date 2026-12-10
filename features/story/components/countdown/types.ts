import type { ReaderColors } from '../reader/types';

/**
 * CountdownCard'ın renkleri: okuyucuda okuma paleti (sepya/siyah dahil), Akış'ta
 * uygulama teması. Okuyucunun `ReaderColors`'ı doğrudan uyar.
 */
export type CountdownPalette = Pick<
  ReaderColors,
  'surface' | 'text' | 'textSecondary' | 'border' | 'borderStrong' | 'accent' | 'accentSoft' | 'onAccentSoft'
>;
