import { renderInlineFormatting } from '@/features/story/utils/richText';
import type { AnchorMatch } from '@/features/story/utils/paragraphAnchors';
import { Fragment, type ReactNode } from 'react';
import type { TextStyle } from 'react-native';
import type { ReaderColors } from '../types';
import { ParagraphCommentMarker } from './ParagraphCommentMarker';

const WORD_JOINER = '\u2060';

type Params = {
  text: string;
  italicStyle: TextStyle;
  /** Satır sırası (paragraf içi) → çapa ve sayı; yorumsuz satır yok. */
  markers: ReadonlyMap<number, AnchorMatch> | undefined;
  colors: ReaderColors;
  onOpen: (anchor: string) => void;
};

/**
 * Görsel paragrafın içeriği: satırlar `\n` ile aynı Text içinde kalır (görünüm
 * değişmez), yorumu olan satırın sonuna işaret eklenir. İtalik `_…_` satır
 * aşmadığı için satır satır biçimlenir.
 */
export function markedParagraph({ text, italicStyle, markers, colors, onOpen }: Params): ReactNode {
  if (!markers?.size) return renderInlineFormatting(text, italicStyle);
  return text.split('\n').map((line, index, lines) => {
    const marker = markers.get(index);
    return (
      <Fragment key={index}>
        {/* Satır sonu boşlukları görünmez ama işareti alt satıra iterdi. */}
        {renderInlineFormatting(marker ? line.trimEnd() : line, italicStyle)}
        {/* Sözcük birleştirici: sağ kenarda işaret tek başına alt satıra kaçmaz, son sözcükle birlikte iner. */}
        {marker ? WORD_JOINER : null}
        {marker ? (
          <ParagraphCommentMarker count={marker.count} anchor={marker.anchor} colors={colors} onPress={onOpen} />
        ) : null}
        {index < lines.length - 1 ? '\n' : null}
      </Fragment>
    );
  });
}
