/**
 * Okuyucunun metin seçimi menüsü (v4 Faz 3).
 * iOS: yamalı react-native-uitextview (scripts/nativePatches/uitextview.cjs).
 * Android: bu modülün native sarmalayıcısı + RN <Text selectable>.
 */
export { SelectableText, isSelectionMenuAvailable } from './src/SelectableText';
export type { LastLine, MenuAction, MenuActionEvent, SelectableTextProps, SelectionChange, TextSpan } from './src/types';
