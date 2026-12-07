import type { StyleProp, TextStyle } from 'react-native';

/** Metnin bir parçası; italik gibi satır içi biçim için ayrı stil. */
export type TextSpan = { text: string; style?: StyleProp<TextStyle> };

export type MenuAction = { key: string; title: string };

/** Pencere koordinatında (pt / dp) seçim sınırı. */
export type SelectionRect = { x: number; y: number; width: number; height: number };

/** `start`/`end` gösterilen metindeki UTF-16 konumları; `start === end` seçim yok demek. */
export type SelectionChange = { start: number; end: number; rect: SelectionRect | null };

export type MenuActionEvent = { key: string; start: number; end: number; text: string };

/** Son satırın sağ kenarı, üstü ve yüksekliği (metnin kendi koordinatında). */
export type LastLine = { right: number; top: number; height: number };

export type SelectableTextProps = {
  spans: TextSpan[];
  style?: StyleProp<TextStyle>;
  selectionColor?: string;
  /** Sistem menüsünün başına eklenen maddeler (A1). */
  menuActions?: MenuAction[];
  /** true: sistem menüsü açılmaz, menüyü çağıran çizer (`onSelectionChange.rect`). */
  hideSystemMenu?: boolean;
  /** Her değişiminde etkin seçim temizlenir. */
  clearSelectionToken?: number;
  onMenuAction?: (event: MenuActionEvent) => void;
  onSelectionChange?: (event: SelectionChange) => void;
  onLastLine?: (line: LastLine) => void;
  testID?: string;
};

export const toRect = (x: number, y: number, width: number, height: number): SelectionRect | null =>
  width > 0 && height > 0 ? { x, y, width, height } : null;
