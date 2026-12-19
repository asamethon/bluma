import { StyleSheet, UIManager, Text, type TextStyle } from 'react-native';
import RNUITextViewChild from 'react-native-uitextview/src/RNUITextViewChildNativeComponent';
import RNUITextView from 'react-native-uitextview/src/RNUITextViewNativeComponent';
import { toRect, type SelectableTextProps } from './types';
import { wellFormed } from './wellFormed';

/** Yamalı react-native-uitextview binary'de mi? Yoksa düz RN Text'e düşülür. */
export const isSelectionMenuAvailable = UIManager.hasViewManagerConfig('RNUITextView');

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
  const { onMenuAction, onSelectionChange, onLastLine } = props;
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
      onTextLayout={onLastLine && (({ nativeEvent: e }) =>
        onLastLine({ right: e.lastLineRight, top: e.lastLineTop, height: e.lastLineHeight }))}
    >
      {props.spans.map((span, index) => (
        <RNUITextViewChild
          key={index}
          // Yarım emoji native'de NULL UTF-8'e düşüp drawRect'te çökertebilir.
          text={wellFormed(span.text)}
          style={nativeStyle({ ...base, ...StyleSheet.flatten(span.style) })}
        />
      ))}
    </RNUITextView>
  );
}
