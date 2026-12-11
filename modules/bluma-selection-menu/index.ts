/**
 * Okuyucunun metin seçimi menüsü (v4 Faz 3).
 * iOS: yamalı react-native-uitextview (scripts/nativePatches/uitextview.cjs).
 * Android: bu modülün native sarmalayıcısı + RN <Text selectable>.
 */
export { SelectableText, isSelectionMenuAvailable, isSingleTextAvailable } from './src/SelectableText';
export type { LastLine, TextRow, MenuAction, MenuActionEvent, SelectableTextProps, SelectionChange, TextSpan } from './src/types';
