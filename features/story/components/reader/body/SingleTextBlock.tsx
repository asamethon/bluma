import { SelectableText, type SelectionChange, type TextRow } from '@/modules/bluma-selection-menu';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectionChanged, selectionCleared } from '@/store/slices/readerSelectionSlice';
import { memo, useMemo, useState } from 'react';
import { Platform, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import type { ParagraphMarkers } from '../../../hooks/useParagraphMarkers';
import { paragraphExcerpt, type ParagraphTarget } from '../../../utils/paragraphComments';
import { rowAt, sameRows, sourceLineAt, type TextBlock } from '../../../utils/singleText';
import { MARKER_DROP, MARKER_HEIGHT, ParagraphCommentMarker, markerSlotWidth } from './ParagraphCommentMarker';
import type { LineShared } from './SelectableLine';

/** Tek metin bölümünün blok dışından gelen ortak ayarları (SingleTextChapter'da bir kez kurulur). */
export type ChapterShared = LineShared & {
  paragraphs: readonly string[];
  markers: ParagraphMarkers | null;
  /** Doluysa ekran okuyucu her paragrafa "Yorum yaz" eylemi ekler. */
  commentLabel?: string;
  onComment: (target: ParagraphTarget) => void;
  focusParagraph: number | null;
  onFocusLayout: (event: LayoutChangeEvent) => void;
};

/** İşaretin yer tutucusu (`reserve`) görünen satırın sağ ucuna dahil mi (platform ölçümü). */
const RESERVE_IN_ROW = Platform.OS === 'ios';

/** Yer tutucu ve bağlayıcı boşluk seçilen metne/alıntıya girmez. */
const plain = (text: string) => text.replace(/ +/g, '').replace(/ /g, ' ');

type Props = { chapter: ChapterShared; block: TextBlock; style?: StyleProp<ViewStyle> };

/**
 * Tek metin bölümünün bir bloğu (3.11.2): ardışık paragraflar tek seçilebilir metin.
 * Seçim başladığı satıra bağlanır (çapa, yorum); işaretler satır konumlarından çizilir.
 */
export const SingleTextBlock = memo(function SingleTextBlock({ chapter, block, style }: Props) {
  const dispatch = useAppDispatch();
  const key = `${chapter.storyId}:${chapter.chapterIndex}:b${block.paragraphs[0]}`;
  const clearToken = useAppSelector(state => state.readerSelection.clearToken);
  const dropped = useAppSelector(state => state.readerSelection.dropped[key] ?? 0);
  const [rows, setRows] = useState<TextRow[]>([]);
  const [width, setWidth] = useState(0);
  const display = useMemo(() => block.spans.map(span => span.text).join(''), [block.spans]);
  const markerOf = (paragraph: number, line: number) => chapter.markers?.[paragraph]?.get(line);

  const onSelectionChange = ({ start, end, rect }: SelectionChange) => {
    const line = sourceLineAt(block.lines, start);
    if (end <= start || !line) {
      dispatch(selectionCleared(key));
      return;
    }
    const marker = markerOf(line.paragraph, line.line);
    dispatch(selectionChanged({
      key, storyId: chapter.storyId, chapterIndex: chapter.chapterIndex,
      text: plain(display.slice(start, end)), anchor: marker?.anchor ?? line.slot.anchor, order: line.slot.order,
      paragraph: line.paragraph + 1, count: marker?.count ?? 0, rect,
    }));
  };

  const onAccessibilityComment = (index: number) => {
    const paragraph = block.paragraphs[index];
    const line = block.lines.find(item => item.paragraph === paragraph && item.slot.anchor);
    if (!line?.slot.anchor) return;
    const marker = markerOf(paragraph, line.line);
    chapter.onComment({
      anchor: marker?.anchor ?? line.slot.anchor, order: line.slot.order, paragraph: paragraph + 1,
      excerpt: paragraphExcerpt(chapter.paragraphs[paragraph]?.split('\n')[line.line] ?? ''), count: marker?.count ?? 0,
    });
  };

  const markers = rows.length && width ? block.lines.flatMap(line => {
    const marker = markerOf(line.paragraph, line.line);
    const row = marker && rowAt(rows, line.end);
    if (!marker || !row) return [];
    const slot = markerSlotWidth(marker.count);
    const left = Math.min(RESERVE_IN_ROW ? row.right - slot : row.right, width - slot);
    const top = row.top + (row.height - MARKER_HEIGHT) / 2 - MARKER_DROP;
    return [(
      <View key={`m-${line.paragraph}-${line.line}`} style={{ position: 'absolute', left, top }}>
        <ParagraphCommentMarker count={marker.count} anchor={marker.anchor} colors={chapter.colors} onPress={chapter.onOpen} />
      </View>
    )];
  }) : null;

  // Bildirimden gelişte hedef paragrafın ilk satırı: görünmez ölçü kutusu, okuyucu oraya kayar.
  const focusLine = block.paragraphs.includes(chapter.focusParagraph ?? -1)
    ? block.lines.find(line => line.paragraph === chapter.focusParagraph) : undefined;
  const focusRow = focusLine && rowAt(rows, focusLine.start);

  return (
    <View style={style} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <SelectableText
        spans={block.spans}
        style={chapter.textStyle}
        selectionColor={chapter.selectionColor}
        hideSystemMenu
        clearSelectionToken={clearToken + dropped}
        onSelectionChange={onSelectionChange}
        // Android her çizimde satırları yeniden bildirir: aynıysa state değişmez (döngü olmaz).
        onRows={next => setRows(previous => (sameRows(previous, next) ? previous : next))}
        paragraphStarts={block.paragraphStarts}
        commentActionLabel={chapter.commentLabel}
        onAccessibilityComment={chapter.commentLabel ? onAccessibilityComment : undefined}
      />
      {markers}
      {focusRow ? (
        <View
          key={`focus-${chapter.focusParagraph}`}
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, right: 0, top: focusRow.top, height: focusRow.height }}
          onLayout={chapter.onFocusLayout}
        />
      ) : null}
    </View>
  );
});
