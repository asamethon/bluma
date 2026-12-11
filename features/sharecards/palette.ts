import type { CardBackground } from './types';

/**
 * Kartın sabit paleti: uygulama temasından bağımsızdır, paylaşılan görsel
 * Koyu ya da Aydınlık temada aynı çıkar. Değerler tasarım panosundan
 * (design-refs/v4-tasarim/tur3-yazar/Kart-Ailesi).
 */
export type CardPalette = {
  bg: string;
  line: string;
  ink: string;
  muted: string;
  tag: string;
  ctaBg: string;
  ctaInk: string;
  /** Üst satırdaki küçük künye (hikâye adı vb.). */
  eyebrow: string;
  /** Kapak yokken ya da yüklenirken kapağın zemini. */
  coverBg: string;
  /** Soru kutusu gibi iç yüzeyler. */
  surface: string;
  /** Sadık Okur rozetinin bal rengi (açık zeminde koyulaşır ki okunsun). */
  honey: string;
};

export const CARD_PALETTES: Record<CardBackground, CardPalette> = {
  paper: {
    bg: '#F8F7FC', line: '#E4DFEC', ink: '#211D2C', muted: '#686171', tag: '#686171',
    ctaBg: '#211D2C', ctaInk: '#F8F7FC', eyebrow: '#7057D9', coverBg: '#F1EFF7', surface: '#FFFEFF', honey: '#946510',
  },
  night: {
    bg: '#121116', line: '#363143', ink: '#F4F1F7', muted: '#BBB4C5', tag: '#BBB4C5',
    ctaBg: '#F4F1F7', ctaInk: '#121116', eyebrow: '#BCAAF6', coverBg: '#25222C', surface: '#1C1A22', honey: '#E6C77E',
  },
  lilac: {
    bg: '#EEEAFB', line: '#CFC7DD', ink: '#211D2C', muted: '#5D5568', tag: '#5D5568',
    ctaBg: '#211D2C', ctaInk: '#EEEAFB', eyebrow: '#5138B5', coverBg: '#E2DCF4', surface: '#FFFEFF', honey: '#8A5D0C',
  },
};

/** Çiçek işareti: yaprak ve göbek. */
export const BLOOM = { petal: '#DE5B88', core: '#E7B85C' } as const;
