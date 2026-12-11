import type { RefObject } from 'react';
import { PixelRatio } from 'react-native';
import { captureRef, type ViewShotRef } from 'react-native-view-shot';
import { CARD_SIZE, type CardFormat } from '../types';

/** Dışa aktarım kaynağı bu genişlikte (nokta) çizilir; 2x/3x ekranda büyütme olmaz. */
export const CARD_EXPORT_WIDTH = 540;

/**
 * Ekran dışı kartı PNG'ye çevirir (geçici dosya). view-shot ölçüyü nokta
 * olarak alır (× ekran ölçeği); hedef piksel sabit: Story 1080 × 1920,
 * Gönderi 1080 × 1350. Paylaşım ve Native testlerdeki dışa aktarım
 * kontrolü aynı yolu kullanır.
 */
export function captureCard(ref: RefObject<ViewShotRef | null>, format: CardFormat): Promise<string> {
  const size = CARD_SIZE[format];
  const ratio = PixelRatio.get();
  return captureRef(ref, { format: 'png', result: 'tmpfile', width: size.width / ratio, height: size.height / ratio });
}
