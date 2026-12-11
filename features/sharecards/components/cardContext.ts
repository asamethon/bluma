import { createContext, useContext } from 'react';
import { CARD_PALETTES, type CardPalette } from '../palette';
import type { CardFormat } from '../types';

/** Kartın tasarım genişliği (pano: 300 × 533). Her ölçü bu tabana göre ölçeklenir. */
export const CARD_BASE_WIDTH = 300;

type CardContextValue = {
  /** Tasarım ölçüsünü (300 taban) gerçek genişliğe çevirir. */
  px: (value: number) => number;
  palette: CardPalette;
  format: CardFormat;
};

export const CardContext = createContext<CardContextValue>({
  px: value => value,
  palette: CARD_PALETTES.paper,
  format: 'story',
});

/** Varyant içerikleri ölçeği ve paleti iskeletten buradan alır (prop zinciri yok). */
export const useCard = () => useContext(CardContext);
