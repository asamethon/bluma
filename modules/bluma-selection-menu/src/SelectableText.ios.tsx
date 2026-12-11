import { requireOptionalNativeModule } from 'expo';
import { StyleSheet, UIManager, Text, type TextStyle } from 'react-native';
import RNUITextViewChild from 'react-native-uitextview/src/RNUITextViewChildNativeComponent';
import RNUITextView from 'react-native-uitextview/src/RNUITextViewNativeComponent';
import { toRect, type SelectableTextProps } from './types';

/** Yamalı react-native-uitextview binary'de mi? Yoksa düz RN Text'e düşülür. */
export const isSelectionMenuAvailable = UIManager.hasViewManagerConfig('RNUITextView');

/** 3.11.2 yaması (satır konumları, paragraf başına VoiceOver) binary'de mi? */
export const isSingleTextAvailable = isSelectionMenuAvailable
  && requireOptionalNativeModule<{ singleText?: boolean }>('BlumaSelectionMenu')?.singleText === true;

type NativeWeight = 'normal' | 'bold' | 'ultraLight' | 'light' | 'medium' | 'semibold' | 'heavy';

const WEIGHTS: Record<string, NativeWeight> = {
  bold: 'bold', '100': 'ultraLight', '200': 'ultraLight', '300': 'light', '500': 'medium',
  '600': 'semibold', '700': 'semibold', '800': 'bold', '900': 'heavy',
};

/**
 * Codegen enum'u sayısal ağırlığı kabul etmez; kütüphanenin `flattenStyles`'ı gibi çevrilir.
 * `cursor` (yalnız web) atılır: `expo start`'ın ürettiği expo-env.d.ts onu `string`
 * yapar ve yerel stil tipine uymaz; native görünüm zaten okumaz.
 */
function nativeStyle({ cursor, ...style }: TextStyle) {
  return {
    ...style,
    fontWeight: WEIGHTS[String(style.fontWeight ?? 'normal')] ?? 'normal',
    backgroundColor: style.backgroundColor ?? 'transparent',
    shadowOffset: style.shadowOffset ?? { width: 0, height: 0 },
  };
}

/**
 * iOS: UITextView tabanlı seçilebilir paragraf. Metnin bir kısmı seçilir; menü
 * maddeleri sistem menüsüne eklenir ya da sistem menüsü gizlenir.
 */
export function SelectableText(props: SelectableTextProps) {
  const base = StyleSheet.flatten(props.style) ?? {};
  if (!isSelectionMenuAvailable) {
    return (
      <Text style={props.style} testID={props.testID}>
        {props.spans.map((span, index) => (span.style ? <Text key={index} style={span.style}>{span.text}</Text> : span.text))}
      </Text>
    );
  }
  const actions = props.menuActions ?? [];
  const { onMenuAction, onSelectionChange, onLastLine, onRows, onAccessibilityComment } = props;
  return (
    <RNUITextView
      testID={props.testID}
      selectable
      style={nativeStyle(base)}
      selectionColor={props.selectionColor}
      menuActionKeys={actions.map(action => action.key)}
      menuActionTitles={actions.map(action => action.title)}
      hideSystemMenu={props.hideSystemMenu ?? false}
      clearSelectionToken={props.clearSelectionToken ?? 0}
      onMenuAction={onMenuAction && (({ nativeEvent: e }) => onMenuAction({ key: e.key, start: e.start, end: e.end, text: e.text }))}
      onSelectionChange={onSelectionChange && (({ nativeEvent: e }) =>
        onSelectionChange({ start: e.start, end: e.end, rect: toRect(e.x, e.y, e.width, e.height) }))}
      onTextLayout={(onLastLine || onRows) && (({ nativeEvent: e }) => {
        onLastLine?.({ right: e.lastLineRight, top: e.lastLineTop, height: e.lastLineHeight });
        onRows?.((e.lineStarts ?? []).map((start, index) => ({
          start, top: e.lineTops[index] ?? 0, right: e.lineRights[index] ?? 0, height: e.lineHeights[index] ?? 0,
        })));
      })}
      accessibilityParagraphStarts={props.paragraphStarts ?? []}
      accessibilityCommentTitle={props.commentActionLabel ?? ''}
      onAccessibilityComment={onAccessibilityComment && (({ nativeEvent: e }) => onAccessibilityComment(e.paragraph))}
    >
      {props.spans.map((span, index) => (
        <RNUITextViewChild
          key={index}
          text={span.text}
          style={nativeStyle({ ...base, ...StyleSheet.flatten(span.style) })}
        />
      ))}
    </RNUITextView>
  );
}
