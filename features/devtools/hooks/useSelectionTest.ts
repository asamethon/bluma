import type { LastLine, MenuActionEvent, SelectionChange, TextSpan } from '@/modules/bluma-selection-menu';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';

/** Okuyucudaki gibi bir paragraf: italik parça ve Türkçe harflerle (kırpılma denemesi). */
export const SAMPLE_SPANS: TextSpan[] = [
  { text: 'Şehrin ışıkları söndüğünde İpek pencereyi araladı. Rüzgâr, ' },
  { text: 'yıllardır kimsenin açmadığı', style: { fontStyle: 'italic' } },
  { text: ' çekmeceden sararmış bir mektup getirdi; ilk satırı okur okumaz ğıçöşü gibi tuhaf bir iz gördü.' },
];
const SAMPLE_TEXT = SAMPLE_SPANS.map(span => span.text).join('');

/** A1 (sistem menüsü) maddeleri. Kopyala sistemin kendisi; Alıntı kartı Faz 3'te gizli. */
export const SYSTEM_MENU_ACTIONS = [
  { key: 'share_feed', title: 'Akış’ta paylaş' },
  { key: 'comment', title: 'Yorum yaz' },
];

/** Tasarımdaki ters renkli katmanın maddeleri. */
export const OVERLAY_ACTIONS = [...SYSTEM_MENU_ACTIONS, { key: 'copy', title: 'Kopyala' }];

/**
 * Seçim menüsü denemesi: iki kip (sistem menüsüne madde / sistem menüsü gizli +
 * JS katmanı), olay günlüğü ve paragraf sonu işaretinin konumu.
 */
export function useSelectionTest() {
  const [hideSystemMenu, setHideSystemMenu] = useState(false);
  const [selection, setSelection] = useState<SelectionChange | null>(null);
  const [overlayHidden, setOverlayHidden] = useState(false);
  const [clearToken, setClearToken] = useState(0);
  const [lastLine, setLastLine] = useState<LastLine | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const push = (line: string) => setLog(previous => [line, ...previous].slice(0, 6));

  const onSelectionChange = (event: SelectionChange) => {
    const active = event.end > event.start;
    setSelection(active ? event : null);
    setOverlayHidden(false);
    const where = event.rect ? ` @${Math.round(event.rect.x)},${Math.round(event.rect.y)} ${Math.round(event.rect.width)}×${Math.round(event.rect.height)}` : '';
    push(active ? `seçim ${event.start}–${event.end}${where}` : 'seçim temizlendi');
  };

  const onMenuAction = (event: MenuActionEvent) =>
    push(`sistem menüsü: ${event.key} «${event.text.slice(0, 32)}» ${event.start}–${event.end}`);

  const runOverlayAction = (key: string) => {
    if (!selection) return;
    const text = SAMPLE_TEXT.slice(selection.start, selection.end);
    if (key === 'copy') void Clipboard.setStringAsync(text);
    push(`katman: ${key} «${text.slice(0, 32)}»`);
    setSelection(null);
    setClearToken(token => token + 1);
  };

  return {
    hideSystemMenu,
    setHideSystemMenu,
    clearToken,
    lastLine,
    setLastLine,
    log,
    /** Katman yalnız gizli kipte, etkin seçim varken ve kaydırma başlamamışken. */
    overlaySelection: hideSystemMenu && !overlayHidden ? selection : null,
    hideOverlay: () => setOverlayHidden(true),
    clearSelection: () => setClearToken(token => token + 1),
    onSelectionChange,
    onMenuAction,
    runOverlayAction,
  };
}

export type SelectionTest = ReturnType<typeof useSelectionTest>;
