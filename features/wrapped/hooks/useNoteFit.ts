import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { nextNoteFit } from '../utils/closingNote';

interface Fit { fit: number; region: number; content: number }

/**
 * Taşma güvencesi: metin bloğu ayrılan alana sığmazsa başlık ve gövde yazısı
 * adım adım küçülür (yalnız küçülür, büyümez). Uzunluk tahmini (isCompactNote)
 * düzeni seçer; bu kanca geniş harfli ya da 3 satıra taşan uç durumları yakalar.
 * Durum ekrana özel ve geçicidir; iki ölçüm aynı karede gelebildiği için
 * çarpanla birlikte tek durumda, işlevsel güncellemeyle tutulur.
 */
export function useNoteFit() {
  const [state, setState] = useState<Fit>({ fit: 1, region: 0, content: 0 });
  const measure = (key: 'region' | 'content') => (e: LayoutChangeEvent) => {
    const height = e.nativeEvent.layout.height;
    setState(prev => {
      const next = { ...prev, [key]: height };
      if (!next.region || !next.content) return next;
      return { ...next, fit: nextNoteFit(prev.fit, next.content, next.region) };
    });
  };
  return { fit: state.fit, onRegionLayout: measure('region'), onContentLayout: measure('content') };
}
