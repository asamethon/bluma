import { Text } from '@/components/ui';
import { memo } from 'react';
import { View, type LayoutChangeEvent, type TextStyle } from 'react-native';
import type { LineMarker } from '../../../hooks/useParagraphMarkers';
import { readerStyles as styles } from '../../../styles/readerStyles';
import { splitDropCap } from '../../../utils/readerSafeText';
import type { ReaderColors } from '../types';
import { markedParagraph } from './MarkedParagraph';

type Props = {
  text: string;
  markers: ReadonlyMap<number, LineMarker> | undefined;
  textStyle: TextStyle;
  italicStyle: TextStyle;
  colors: ReaderColors;
  onOpen: (anchor: string) => void;
  /** İlk metin paragrafının büyük baş harfi (yalnız harf/rakamla başlıyorsa ayrılır). */
  dropCap?: TextStyle;
  onLayout?: (event: LayoutChangeEvent) => void;
};

/**
 * Düz (native seçilebilir olmayan) okuyucu paragrafı: tek Text, yorum işaretleri
 * satır sonunda. memo: seçilebilir pencere kaydıkça gövde yeniden çizilir ama
 * girdisi değişmeyen paragraf çizilmez.
 */
export const PlainParagraph = memo(function PlainParagraph({ text, markers, textStyle, italicStyle, colors, onOpen, dropCap, onLayout }: Props) {
  const cap = dropCap ? splitDropCap(text) : null;
  const body = (value: string) => markedParagraph({ text: value, italicStyle, markers, colors, onOpen });
  if (cap && dropCap) {
    return (
      <View style={styles.dropCapRow} onLayout={onLayout}>
        <Text style={[styles.dropCap, dropCap]}>{cap.cap}</Text>
        <Text style={[styles.bodyText, textStyle, styles.flexText]}>{body(cap.rest)}</Text>
      </View>
    );
  }
  return <Text onLayout={onLayout} style={[styles.bodyText, textStyle]}>{body(text)}</Text>;
});
