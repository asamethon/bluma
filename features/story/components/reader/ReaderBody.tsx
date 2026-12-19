import { Skeleton, Text } from '@/components/ui';
import { alpha, useTheme } from '@/constants/theme';
import { StoryMedia } from '@/features/story/components/StoryMedia';
import { parseMediaToken } from '@/features/story/utils/mediaToken';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';
import type { ChapterCommentStats } from '@/types';
import { useParagraphMarkers } from '../../hooks/useParagraphMarkers';
import { useSelectionMenuEnabled } from '../../hooks/useReaderFeatureGates';
import { lineLayout, type LineSlot } from '../../utils/readerSelection';
import { findParagraphTarget, type ParagraphTarget } from '../../utils/paragraphComments';
import { readerStyles as styles } from '../../styles/readerStyles';
import { splitDropCap } from '../../utils/readerSafeText';
import { markedParagraph } from './body/MarkedParagraph';
import { ParagraphBoundary } from './body/ParagraphBoundary';
import { SelectableParagraph } from './body/SelectableParagraph';
import type { LineShared } from './body/SelectableLine';
import type { ReaderColors } from './types';

const NO_SLOTS: readonly LineSlot[] = [];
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

/**
 * memo: çubuklar açılıp kapanınca (kaydırma yönü değişimi) okuyucu yeniden çizilir;
 * gövde yalnız kendi girdileri değişince çizilir. Uzun bölümde yüzlerce satırdır.
 */
export const ReaderBody = memo(function ReaderBody(props: Props) {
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
  // Satır stilleri de sabit: satır içi nesne memo'yu her render'da bozardı.
  const gapStyle = useMemo(() => ({ marginTop: fontSize }), [fontSize]);
  const dropCap = useMemo(() => ({ color: props.accentColor, fontFamily: fonts.serif }), [fonts.serif, props.accentColor]);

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

  const item = (paragraph: string, index: number) => {
    const media = parseMediaToken(paragraph);
    if (media) return <StoryMedia key={`media-${index}`} media={media} />;
    // Hedef paragraf yeni anahtarla yeniden bağlanır: onLayout ölçümü kesin gelir.
    const focused = index === props.focusParagraph;
    const key = focused ? `focus-${index}` : index;
    const onLayout = focused ? props.onFocusLayout : undefined;
    if (slots) {
      // Emoji/noktalama ile başlayan paragrafta baş harf ayrılmaz (vekil çifti bölünmez).
      const first = index === props.firstTextIndex && !!splitDropCap(paragraph);
      return (
        <SelectableParagraph
          key={key}
          onLayout={onLayout}
          shared={shared}
          text={paragraph}
          paragraph={index}
          slots={slots[index] ?? NO_SLOTS}
          markers={markers?.[index]}
          dropCap={first ? dropCap : undefined}
          style={first ? undefined : gapStyle}
        />
      );
    }
    const cap = index === props.firstTextIndex ? splitDropCap(paragraph) : null;
    if (cap) {
      return (
        <View key={key} style={styles.dropCapRow} onLayout={onLayout}>
          <Text style={[styles.dropCap, dropCap]}>{cap.cap}</Text>
          <Text style={[styles.bodyText, textStyle, styles.flexText]}>{content(cap.rest, index)}</Text>
        </View>
      );
    }
    return (
      <Text key={key} onLayout={onLayout} style={[styles.bodyText, textStyle, { marginTop: props.fontSize }]}>
        {content(paragraph, index)}
      </Text>
    );
  };

  // Tek paragrafın beklenmedik verisi bölümü düşürmez: o parça düz metin olarak kalır.
  return (
    <View style={styles.storyBody}>
      {props.paragraphs.map((paragraph, index) => (
        <ParagraphBoundary
          key={index === props.focusParagraph ? `focus-${index}` : index}
          text={paragraph}
          style={[styles.bodyText, textStyle, { marginTop: props.fontSize }]}
        >
          {item(paragraph, index)}
        </ParagraphBoundary>
      ))}
    </View>
  );
});
