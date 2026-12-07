import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { toRect, type MenuAction, type SelectableTextProps } from './types';

type NativeEvent<T> = { nativeEvent: T };
type NativeProps = {
  menuActions: MenuAction[];
  hideSystemMenu: boolean;
  clearSelectionToken: number;
  onMenuAction?: (event: NativeEvent<{ key: string; start: number; end: number; text: string }>) => void;
  onSelectionChange?: (event: NativeEvent<{ start: number; end: number; x: number; y: number; width: number; height: number }>) => void;
  children: ReactNode;
};

/** Android modülü binary'de mi? Yoksa metin yine seçilebilir, menü sistemin kendisi. */
export const isSelectionMenuAvailable = requireOptionalNativeModule('BlumaSelectionMenu') != null;

const NativeSelectionMenu = isSelectionMenuAvailable ? requireNativeView<NativeProps>('BlumaSelectionMenu') : null;

/**
 * Android: RN Text (selectable) kalır, böylece satır yüksekliği ve Türkçe harf
 * kırpılması davranışı değişmez; seçim menüsünü native sarmalayıcı yönetir.
 */
export function SelectableText(props: SelectableTextProps) {
  const { onMenuAction, onSelectionChange, onLastLine } = props;
  const text = (
    <Text
      selectable
      testID={props.testID}
      style={props.style}
      selectionColor={props.selectionColor}
      onTextLayout={onLastLine && (({ nativeEvent }) => {
        const last = nativeEvent.lines[nativeEvent.lines.length - 1];
        if (last) onLastLine({ right: last.x + last.width, top: last.y, height: last.height });
      })}
    >
      {props.spans.map((span, index) => (span.style ? <Text key={index} style={span.style}>{span.text}</Text> : span.text))}
    </Text>
  );
  if (!NativeSelectionMenu) return text;
  return (
    <NativeSelectionMenu
      menuActions={props.menuActions ?? []}
      hideSystemMenu={props.hideSystemMenu ?? false}
      clearSelectionToken={props.clearSelectionToken ?? 0}
      onMenuAction={onMenuAction && (({ nativeEvent: e }) => onMenuAction(e))}
      onSelectionChange={onSelectionChange && (({ nativeEvent: e }) =>
        onSelectionChange({ start: e.start, end: e.end, rect: toRect(e.x, e.y, e.width, e.height) }))}
    >
      {text}
    </NativeSelectionMenu>
  );
}
