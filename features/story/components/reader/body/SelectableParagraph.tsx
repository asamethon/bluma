import { Text } from '@/components/ui';
import { memo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { LineMarker } from '../../../hooks/useParagraphMarkers';
import { readerStyles as styles } from '../../../styles/readerStyles';
import type { LineSlot } from '../../../utils/readerSelection';
import { SelectableLine, type LineShared } from './SelectableLine';

type Props = {
  shared: LineShared;
  text: string;
  paragraph: number;
  slots: readonly LineSlot[];
  markers: ReadonlyMap<number, LineMarker> | undefined;
  /** İlk metin paragrafının büyük baş harfi. */
  dropCap?: { color: string; fontFamily: string };
  style?: StyleProp<ViewStyle>;
};

/**
 * Seçim menüsü açıkken görsel paragraf: her satır ayrı seçilebilir metin. Satırlar
 * arası boşluk eklenmez; düz Text'teki `\n` satırlarıyla aynı görünür. Seçim
 * satırı aşamaz: "Yorum yaz" seçimin satırına bağlanır.
 */
export const SelectableParagraph = memo(function SelectableParagraph({ shared, text, paragraph, slots, markers, dropCap, style }: Props) {
  const lines = (dropCap ? text.slice(1) : text).split('\n');
  const body = lines.map((line, index) => (
    <SelectableLine
      key={index}
      shared={shared}
      text={line}
      paragraph={paragraph}
      line={index}
      anchor={slots[index]?.anchor ?? null}
      order={slots[index]?.order ?? 0}
      marker={markers?.get(index)}
      prefix={dropCap && index === 0 ? text.charAt(0) : undefined}
    />
  ));
  if (!dropCap) return <View style={style}>{body}</View>;
  return (
    <View style={[styles.dropCapRow, style]}>
      <Text style={[styles.dropCap, dropCap]}>{text.charAt(0)}</Text>
      <View style={styles.flexText}>{body}</View>
    </View>
  );
});
