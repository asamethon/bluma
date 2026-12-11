import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { rowsFromLines, toRect, type MenuAction, type SelectableTextProps } from './types';

type NativeEvent<T> = { nativeEvent: T };
type NativeProps = {
  menuActions: MenuAction[];
  hideSystemMenu: boolean;
  clearSelectionToken: number;
  onMenuAction?: (event: NativeEvent<{ key: string; start: number; end: number; text: string }>) => void;
  onSelectionChange?: (event: NativeEvent<{ start: number; end: number; x: number; y: number; width: number; height: number }>) => void;
  paragraphStarts: number[];
  commentActionLabel: string;
  onAccessibilityComment?: (event: NativeEvent<{ paragraph: number }>) => void;
  children: ReactNode;
};

/** Android modülü binary'de mi? Yoksa metin yine seçilebilir, menü sistemin kendisi. */
const nativeModule = requireOptionalNativeModule<{ singleText?: boolean }>('BlumaSelectionMenu');
export const isSelectionMenuAvailable = nativeModule != null;

/** 3.11.2: paragraf başına TalkBack düğümleri binary'de mi? */
export const isSingleTextAvailable = nativeModule?.singleText === true;

const NativeSelectionMenu = isSelectionMenuAvailable ? requireNativeView<NativeProps>('BlumaSelectionMenu') : null;

/**
 * Android: RN Text (selectable) kalır, böylece satır yüksekliği ve Türkçe harf
 * kırpılması davranışı değişmez; seçim menüsünü native sarmalayıcı yönetir.
 */
export function SelectableText(props: SelectableTextProps) {
  const { onMenuAction, onSelectionChange, onLastLine, onRows, onAccessibilityComment } = props;
  const text = (
    <Text
      selectable
      testID={props.testID}
      style={props.style}
      selectionColor={props.selectionColor}
      onTextLayout={(onLastLine || onRows) && (({ nativeEvent }) => {
        const last = nativeEvent.lines[nativeEvent.lines.length - 1];
        if (last) onLastLine?.({ right: last.x + last.width, top: last.y, height: last.height });
        onRows?.(rowsFromLines(nativeEvent.lines));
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
      paragraphStarts={props.paragraphStarts ?? []}
      commentActionLabel={props.commentActionLabel ?? ''}
      onAccessibilityComment={onAccessibilityComment && (({ nativeEvent: e }) => onAccessibilityComment(e.paragraph))}
      onMenuAction={onMenuAction && (({ nativeEvent: e }) => onMenuAction(e))}
      onSelectionChange={onSelectionChange && (({ nativeEvent: e }) =>
        onSelectionChange({ start: e.start, end: e.end, rect: toRect(e.x, e.y, e.width, e.height) }))}
    >
      {text}
    </NativeSelectionMenu>
  );
}
