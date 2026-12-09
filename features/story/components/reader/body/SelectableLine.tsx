import { SelectableText, type LastLine, type SelectionChange } from '@/modules/bluma-selection-menu';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectionChanged, selectionCleared } from '@/store/slices/readerSelectionSlice';
import { memo, useMemo, useState } from 'react';
import { View, type LayoutChangeEvent, type TextStyle } from 'react-native';
import type { LineMarker } from '../../../hooks/useParagraphMarkers';
import { lineSpans, selectedText } from '../../../utils/readerSelection';
import type { ReaderColors } from '../types';
import { MARKER_DROP, MARKER_HEIGHT, ParagraphCommentMarker, markerSlotWidth } from './ParagraphCommentMarker';

/** Bölümdeki bütün satırların paylaştığı ayarlar (ReaderBody'de bir kez kurulur). */
export type LineShared = {
  storyId: string;
  chapterIndex: number;
  textStyle: TextStyle;
  italicStyle: TextStyle;
  selectionColor: string;
  colors: ReaderColors;
  onOpen: (anchor: string) => void;
};

type Props = {
  shared: LineShared;
  text: string;
  /** Görsel paragraf (0'dan) ve paragraf içi satır sırası. */
  paragraph: number;
  line: number;
  /** Satırın çapası (boş satırda null) ve bölümdeki düz sırası. */
  anchor: string | null;
  order: number;
  marker: LineMarker | undefined;
  /** Ayrı çizilen büyük baş harf (ilk paragrafın ilk satırı). */
  prefix?: string;
};

/**
 * Seçim menüsü açıkken okuyucunun bir satırı (v4 3.11): seçilebilir metin, seçim
 * store'a gider (menüyü ReaderSelectionMenu çizer). Yorum işareti metnin içine
 * giremediği için son satırın sonuna konumlanır; sığmazsa alt satıra iner.
 */
export const SelectableLine = memo(function SelectableLine({ shared, text, paragraph, line, anchor, order, marker, prefix }: Props) {
  const dispatch = useAppDispatch();
  const key = `${shared.storyId}:${shared.chapterIndex}:${paragraph}:${line}`;
  const active = useAppSelector(state => state.readerSelection.active?.key === key);
  const clearToken = useAppSelector(state => state.readerSelection.clearToken);
  // Seçim başka satıra geçince bu satırdaki vurgu da kalkmalı: etkinlik düştükçe sayaç artar.
  const [lost, setLost] = useState({ active, count: 0 });
  if (lost.active !== active) setLost({ active, count: lost.count + (active ? 0 : 1) });
  const [lastLine, setLastLine] = useState<LastLine | null>(null);
  const [width, setWidth] = useState(0);
  const spans = useMemo(() => lineSpans(text, shared.italicStyle), [shared.italicStyle, text]);
  const display = useMemo(() => spans.map(span => span.text).join(''), [spans]);
  const lineHeight = shared.textStyle.lineHeight ?? 0;

  if (!display.trim()) return <View style={{ height: lineHeight }} />;

  const onSelectionChange = ({ start, end, rect }: SelectionChange) => {
    if (end <= start) {
      dispatch(selectionCleared(key));
      return;
    }
    dispatch(selectionChanged({
      key, storyId: shared.storyId, chapterIndex: shared.chapterIndex,
      // İşaretli satırın yorumları eşleşen KAYITLI çapada durur (metin biraz değişmiş olabilir).
      text: selectedText(display, start, end, prefix), anchor: marker?.anchor ?? anchor, order,
      paragraph: paragraph + 1, count: marker?.count ?? 0, rect,
    }));
  };

  let markerStyle = null;
  let dropRow = 0;
  if (marker && lastLine && width) {
    const slot = markerSlotWidth(marker.count);
    const fits = lastLine.right + slot <= width;
    const rowTop = fits ? lastLine.top : lastLine.top + lastLine.height;
    markerStyle = {
      left: fits ? lastLine.right : width - slot,
      top: rowTop + (lastLine.height - MARKER_HEIGHT) / 2 - MARKER_DROP,
    };
    if (!fits) dropRow = lastLine.height;
  }

  return (
    <View onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)} style={{ paddingBottom: dropRow }}>
      <SelectableText
        spans={spans}
        style={shared.textStyle}
        selectionColor={shared.selectionColor}
        hideSystemMenu
        clearSelectionToken={clearToken + lost.count}
        onSelectionChange={onSelectionChange}
        onLastLine={marker ? setLastLine : undefined}
      />
      {marker && markerStyle ? (
        <View style={[{ position: 'absolute' }, markerStyle]}>
          <ParagraphCommentMarker count={marker.count} anchor={marker.anchor} colors={shared.colors} onPress={shared.onOpen} />
        </View>
      ) : null}
    </View>
  );
});
