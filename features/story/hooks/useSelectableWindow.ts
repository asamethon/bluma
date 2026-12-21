import { useAppSelector } from '@/store/hooks';
import { useCallback, useMemo, useState } from 'react';
import { useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { selectableWindow, type ParagraphSpan } from '../utils/selectableWindow';

const NONE: ReadonlySet<number> = new Set();

/**
 * Seçim menüsü açıkken hangi paragrafların native seçilebilir çizileceği
 * (bkz. utils/selectableWindow). Paragrafların yeri onLayout ile ölçülür;
 * gövde yerleşince ve okur bant değiştirdikçe pencere yeniden hesaplanır.
 * İlk çizimde hiçbiri seçilebilir değildir: bölüm düz metin hızıyla açılır.
 */
export function useSelectableWindow(enabled: boolean, paragraphs: readonly string[]) {
  const band = useAppSelector(state => state.readerSelection.viewportBand);
  const { height } = useWindowDimensions();
  // Ölçüm tablosu bölümün metnine bağlı: yeni bölümde boş başlar. Render girdisi
  // değil, onLayout'un yazdığı imperative ölçüm; pencere `measured` artınca okunur.
  const [table, setTable] = useState(() => ({ of: paragraphs, spans: [] as (ParagraphSpan | undefined)[] }));
  const current = table.of === paragraphs ? table : { of: paragraphs, spans: [] };
  if (current !== table) setTable(current);
  const { spans } = current;
  const [measured, setMeasured] = useState(0);

  const onParagraphLayout = useCallback((index: number, event: LayoutChangeEvent) => {
    const { y, height: paragraphHeight } = event.nativeEvent.layout;
    spans[index] = { y, height: paragraphHeight };
  }, [spans]);
  const onBodyLayout = useCallback(() => setMeasured(value => value + 1), []);

  const active = useMemo(
    () => (enabled && measured ? selectableWindow(spans, band, height) : NONE),
    [band, enabled, height, measured, spans],
  );
  return { active, onParagraphLayout, onBodyLayout };
}
