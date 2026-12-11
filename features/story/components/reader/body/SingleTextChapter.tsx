import { StoryMedia } from '@/features/story/components/StoryMedia';
import { useMemo } from 'react';
import { View } from 'react-native';
import { readerStyles as styles } from '../../../styles/readerStyles';
import type { LineSlot } from '../../../utils/readerSelection';
import { singleTextBlocks } from '../../../utils/singleText';
import { markerSlotWidth } from './ParagraphCommentMarker';
import { SelectableParagraph } from './SelectableParagraph';
import { SingleTextBlock, type ChapterShared } from './SingleTextBlock';

type Props = {
  chapter: ChapterShared;
  firstTextIndex: number;
  slots: readonly (readonly LineSlot[])[];
  fontSize: number;
  dropCap: { color: string; fontFamily: string };
};

/**
 * Bölüm tek seçilebilir metin (3.11.2): ilk paragraf büyük baş harfiyle ayrı, ardışık
 * paragraflar görsel/video bloğuna kadar tek metin. Paragraflar arası boşluk satır
 * satır kiptekiyle aynı (`fontSize`).
 */
export function SingleTextChapter({ chapter, firstTextIndex, slots, fontSize, dropCap }: Props) {
  const { paragraphs, markers, italicStyle } = chapter;
  const blocks = useMemo(() => singleTextBlocks(paragraphs, firstTextIndex, slots, {
    italic: italicStyle,
    gap: { fontSize: fontSize * 0.75, lineHeight: fontSize },
    // İşaretli satırın sonunda işaret kadar bölünmez boşluk: sığmazsa son sözcükle alt satıra iner.
    reserve: (paragraph, line) => {
      const marker = markers?.[paragraph]?.get(line);
      if (!marker) return undefined;
      return { text: ` ${' '.repeat(Math.ceil(markerSlotWidth(marker.count) / (fontSize * 0.5)))}` };
    },
  }), [firstTextIndex, fontSize, italicStyle, markers, paragraphs, slots]);

  return (
    <View style={styles.storyBody}>
      {blocks.map(block => {
        if (block.kind === 'media') return <StoryMedia key={`media-${block.paragraph}`} media={block.media} />;
        if (block.kind === 'first') {
          const focused = block.paragraph === chapter.focusParagraph;
          return (
            <SelectableParagraph
              key={focused ? `focus-${block.paragraph}` : block.paragraph}
              onLayout={focused ? chapter.onFocusLayout : undefined}
              shared={chapter}
              text={paragraphs[block.paragraph]}
              paragraph={block.paragraph}
              slots={slots[block.paragraph] ?? []}
              markers={markers?.[block.paragraph]}
              dropCap={dropCap}
            />
          );
        }
        return <SingleTextBlock key={`text-${block.paragraphs[0]}`} chapter={chapter} block={block} style={{ marginTop: fontSize }} />;
      })}
    </View>
  );
}
