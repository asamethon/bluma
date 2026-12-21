import { SelectableText, type LastLine, type SelectionChange } from '@/modules/bluma-selection-menu';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectionChanged, selectionCleared } from '@/store/slices/readerSelectionSlice';
import { memo, useMemo, useState } from 'react';
import { View, type LayoutChangeEvent, type TextStyle } from 'react-native';
import type { LineMarker } from '../../../hooks/useParagraphMarkers';
import { lineAnchor, lineSpans, selectedText } from '../../../utils/readerSelection';
import type { ReaderColors } from '../types';
import { MARKER_DROP, MARKER_HEIGHT, ParagraphCommentMarker, markerSlotWidth } from './ParagraphCommentMarker';

/** Bölümdeki bütün satırların paylaştığı ayarlar (ReaderBody'de bir kez kurulur). */
export type LineShared = {
  storyId: string;
  chapterIndex: number;
  /** Bölümün paragrafları: satırın çapası seçim anında bunlardan bulunur. */
  paragraphs: readonly string[];
  textStyle: TextStyle;
  italicStyle: TextStyle;
  selectionColor: string;
  colors: ReaderColors;
};

type Props = {
  shared: LineShared;
  text: string;
  /** Görsel paragraf (0'dan) ve paragraf içi satır sırası. */
  paragraph: number;
  line: number;
  /** Satırın bölümdeki düz sırası. */
  order: number;
  marker: LineMarker | undefined;
  /** Yorum işaretine dokununca (yalnız işaretli satırda verilir). */
  onOpen?: (anchor: string) => void;
  /** Ayrı çizilen büyük baş harf (ilk paragrafın ilk satırı). */
  prefix?: string;
};

/**
 * Seçim menüsü açıkken okuyucunun bir satırı (v4 3.11): seçilebilir metin, seçim
 * store'a gider (menüyü ReaderSelectionMenu çizer). Yorum işareti metnin içine
 * giremediği için son satırın sonuna konumlanır; sığmazsa alt satıra iner.
 */
export const SelectableLine = memo(function SelectableLine({ shared, text, paragraph, line, order, marker, onOpen, prefix }: Props) {
  const dispatch = useAppDispatch();
  const key = `${shared.storyId}:${shared.chapterIndex}:${paragraph}:${line}`;
  // Yalnız iki sayaca abone olunur; seçim başlarken/sürerken ikisi de değişmez, satır
  // yeniden çizilmez. Seçim başka satıra geçince bu satırın sayacı artar, vurgu kalkar.
  const clearToken = useAppSelector(state => state.readerSelection.clearToken);
  const dropped = useAppSelector(state => state.readerSelection.dropped[key] ?? 0);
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
      text: selectedText(display, start, end, prefix), anchor: marker?.anchor ?? lineAnchor(shared.paragraphs, paragraph, line), order,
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
        clearSelectionToken={clearToken + dropped}
        onSelectionChange={onSelectionChange}
        onLastLine={marker ? setLastLine : undefined}
      />
      {marker && markerStyle && onOpen ? (
        <View style={[{ position: 'absolute' }, markerStyle]}>
          <ParagraphCommentMarker count={marker.count} anchor={marker.anchor} colors={shared.colors} onPress={onOpen} />
        </View>
      ) : null}
    </View>
  );
});
