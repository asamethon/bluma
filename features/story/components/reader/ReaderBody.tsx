import { Skeleton, Text } from '@/components/ui';
import { alpha, useTheme } from '@/constants/theme';
import { StoryMedia } from '@/features/story/components/StoryMedia';
import { parseMediaToken } from '@/features/story/utils/mediaToken';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';
import type { ChapterCommentStats } from '@/types';
import { useParagraphMarkers } from '../../hooks/useParagraphMarkers';
import { useParagraphCommentsEnabled, useSelectionMenuEnabled, useSingleTextEnabled } from '../../hooks/useReaderFeatureGates';
import { lineLayout } from '../../utils/readerSelection';
import { findParagraphTarget, type ParagraphTarget } from '../../utils/paragraphComments';
import { readerStyles as styles } from '../../styles/readerStyles';
import { markedParagraph } from './body/MarkedParagraph';
import { SelectableParagraph } from './body/SelectableParagraph';
import type { LineShared } from './body/SelectableLine';
import { SingleTextChapter } from './body/SingleTextChapter';
import type { ReaderColors } from './types';

const SKELETON_WIDTHS = ['96%', '99%', '92%', '97%', '88%', '99%', '94%', '61%'] as const;

type Props = {
  storyId: string;
  chapterIndex: number;
  paragraphs: string[];
  firstTextIndex: number;
  fontSize: number;
  lineHeightMultiplier: number;
  readingFontFamily: string;
  accentColor: string;
  colors: ReaderColors;
  loading: boolean;
  /** Paragraf yorum sayaçları (`chapterStats`); işaretler bunlardan. */
  stats: ChapterCommentStats | null;
  onOpenParagraph: (target: ParagraphTarget) => void;
  /** Bildirimden gelişte kayılacak paragraf; yeri ölçülünce `onFocusLayout`. */
  focusParagraph: number | null;
  onFocusLayout: (event: LayoutChangeEvent) => void;
};

export function ReaderBody(props: Props) {
  const { fonts } = useTheme();
  const { t } = useTranslation();
  const markers = useParagraphMarkers(props.paragraphs, props.stats);
  const selectable = useSelectionMenuEnabled();
  const slots = useMemo(() => (selectable ? lineLayout(props.paragraphs) : null), [props.paragraphs, selectable]);
  const italic = useMemo(() => ({ fontFamily: fonts.serifBoldItalic }), [fonts.serifBoldItalic]);
  const { onOpenParagraph, paragraphs } = props;
  const open = useMemo(() => (anchor: string) => {
    const target = markers && findParagraphTarget(paragraphs, markers, anchor);
    if (target) onOpenParagraph(target);
  }, [markers, onOpenParagraph, paragraphs]);
  const content = (text: string, index: number) => markedParagraph({
    text, italicStyle: italic, markers: markers?.[index], colors: props.colors, onOpen: open,
  });
  const textStyle = {
    fontSize: props.fontSize,
    lineHeight: props.fontSize * props.lineHeightMultiplier,
    color: props.colors.text,
    fontFamily: props.readingFontFamily,
  };
  const { fontSize, lineHeightMultiplier, readingFontFamily, colors, storyId, chapterIndex } = props;
  // Satırlar memo: paylaşılan ayar değişmedikçe seçim değişimi bütün bölümü yeniden çizdirmez.
  const shared = useMemo<LineShared>(() => ({
    storyId, chapterIndex, italicStyle: italic, selectionColor: colors.accent, colors, onOpen: open,
    textStyle: { fontSize, lineHeight: fontSize * lineHeightMultiplier, color: colors.text, fontFamily: readingFontFamily },
  }), [chapterIndex, colors, fontSize, italic, lineHeightMultiplier, open, readingFontFamily, storyId]);
  const singleText = useSingleTextEnabled();
  const commentLabel = useParagraphCommentsEnabled() ? t('reader.selection.comment') : undefined;
  const { focusParagraph, onFocusLayout } = props;
  const chapter = useMemo(() => ({
    ...shared, paragraphs, markers, commentLabel, onComment: onOpenParagraph, focusParagraph, onFocusLayout,
  }), [commentLabel, focusParagraph, markers, onFocusLayout, onOpenParagraph, paragraphs, shared]);

  // Yüklenirken boş sayfa değil, metnin ritmini taşıyan yer tutucu satırlar:
  // bölüm değiştirince "içerik yok" yanılsaması oluşmaz.
  if (props.loading) {
    return (
      <View style={styles.bodySkeleton}>
        {SKELETON_WIDTHS.map((width, index) => (
          <Skeleton
            key={`${width}-${index}`}
            width={width}
            height={props.fontSize * 0.72}
            color={alpha(props.colors.textSecondary, 0.22)}
          />
        ))}
      </View>
    );
  }

  if (!props.paragraphs.length) {
    return (
      <Text style={[styles.bodyText, textStyle, { color: props.colors.textSecondary, fontStyle: 'italic' }]}>
        {t('reader.emptyChapter')}
      </Text>
    );
  }

  if (slots && singleText) {
    return (
      <SingleTextChapter
        chapter={chapter}
        firstTextIndex={props.firstTextIndex}
        slots={slots}
        fontSize={fontSize}
        dropCap={{ color: props.accentColor, fontFamily: fonts.serif }}
      />
    );
  }

  return (
    <View style={styles.storyBody}>
      {props.paragraphs.map((paragraph, index) => {
        const media = parseMediaToken(paragraph);
        if (media) return <StoryMedia key={`media-${index}`} media={media} />;
        // Hedef paragraf yeni anahtarla yeniden bağlanır: onLayout ölçümü kesin gelir.
        const focused = index === props.focusParagraph;
        const key = focused ? `focus-${index}` : index;
        const onLayout = focused ? props.onFocusLayout : undefined;
        if (slots) {
          const first = index === props.firstTextIndex;
          return (
            <SelectableParagraph
              key={key}
              onLayout={onLayout}
              shared={shared}
              text={paragraph}
              paragraph={index}
              slots={slots[index] ?? []}
              markers={markers?.[index]}
              dropCap={first ? { color: props.accentColor, fontFamily: fonts.serif } : undefined}
              style={first ? undefined : { marginTop: props.fontSize }}
            />
          );
        }
        if (index === props.firstTextIndex) {
          return (
            <View key={key} style={styles.dropCapRow} onLayout={onLayout}>
              <Text style={[styles.dropCap, { color: props.accentColor, fontFamily: fonts.serif }]}>
                {paragraph.charAt(0)}
              </Text>
              <Text style={[styles.bodyText, textStyle, styles.flexText]}>
                {content(paragraph.slice(1), index)}
              </Text>
            </View>
          );
        }
        return (
          <Text key={key} onLayout={onLayout} style={[styles.bodyText, textStyle, { marginTop: props.fontSize }]}>
            {content(paragraph, index)}
          </Text>
        );
      })}
    </View>
  );
}
