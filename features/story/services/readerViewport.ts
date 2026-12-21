import { store } from '@/store';
import { viewportBandChanged } from '@/store/slices/readerSelectionSlice';
import { viewportBandOf } from '../utils/selectableWindow';

/**
 * Okuyucunun kaydırma olayından (32 ms'de bir) yalnız bant değişince yazar:
 * seçilebilir paragraf penceresi yarım ekranda bir kayar, her karede değil.
 */
export function trackReaderViewport(offsetY: number) {
  const band = viewportBandOf(offsetY);
  if (store.getState().readerSelection.viewportBand !== band) store.dispatch(viewportBandChanged(band));
}
