import { Text } from '@/components/ui';
import { memo } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import type { LineMarker } from '../../../hooks/useParagraphMarkers';
import { readerStyles as styles } from '../../../styles/readerStyles';
import { splitDropCap } from '../../../utils/readerSafeText';
import { SelectableLine, type LineShared } from './SelectableLine';

type Props = {
  shared: LineShared;
  text: string;
  paragraph: number;
  /** Paragrafın ilk satırının bölümdeki düz sırası. */
  firstLine: number;
  markers: ReadonlyMap<number, LineMarker> | undefined;
  /** Yorum işaretine dokununca; yalnız işaretli satıra geçer (işaretsiz satırın memo'su bozulmaz). */
  onOpen: (anchor: string) => void;
  /** İlk metin paragrafının büyük baş harfi. */
  dropCap?: { color: string; fontFamily: string };
  style?: StyleProp<ViewStyle>;
  /** Bildirimden gelişte hedef paragrafın yeri (okuyucu oraya kayar). */
  onLayout?: (event: LayoutChangeEvent) => void;
};

/**
 * Seçim menüsü açıkken görsel paragraf: her satır ayrı seçilebilir metin. Satırlar
 * arası boşluk eklenmez; düz Text'teki `\n` satırlarıyla aynı görünür. Seçim
 * satırı aşamaz: "Yorum yaz" seçimin satırına bağlanır.
 */
export const SelectableParagraph = memo(function SelectableParagraph({ shared, text, paragraph, firstLine, markers, onOpen, dropCap, style, onLayout }: Props) {
  // Baş harf yalnız harf/rakamsa ayrılır (ReaderBody de aynı kuralla dropCap verir).
  const cap = dropCap ? splitDropCap(text) : null;
  const lines = (cap ? cap.rest : text).split('\n');
  const body = lines.map((line, index) => (
    <SelectableLine
      key={index}
      shared={shared}
      text={line}
      paragraph={paragraph}
      line={index}
      order={firstLine + index}
      marker={markers?.get(index)}
      onOpen={markers?.has(index) ? onOpen : undefined}
      prefix={cap && index === 0 ? cap.cap : undefined}
    />
  ));
  if (!cap || !dropCap) return <View style={style} onLayout={onLayout}>{body}</View>;
  return (
    <View style={[styles.dropCapRow, style]} onLayout={onLayout}>
      <Text style={[styles.dropCap, dropCap]}>{cap.cap}</Text>
      <View style={styles.flexText}>{body}</View>
    </View>
  );
});
