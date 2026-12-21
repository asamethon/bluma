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
import { useSelectableWindow } from '../../hooks/useSelectableWindow';
import { lineOffsets } from '../../utils/readerSelection';
import { findParagraphTarget, type ParagraphTarget } from '../../utils/paragraphComments';
import { readerStyles as styles } from '../../styles/readerStyles';
import { splitDropCap } from '../../utils/readerSafeText';
import { ParagraphBoundary } from './body/ParagraphBoundary';
import { PlainParagraph } from './body/PlainParagraph';
import { SelectableParagraph } from './body/SelectableParagraph';
import type { LineShared } from './body/SelectableLine';
import type { ReaderColors } from './types';

const noop = () => {};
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
  const offsets = useMemo(() => (selectable ? lineOffsets(props.paragraphs) : null), [props.paragraphs, selectable]);
  const selectWindow = useSelectableWindow(selectable, props.paragraphs);
  const italic = useMemo(() => ({ fontFamily: fonts.serifBoldItalic }), [fonts.serifBoldItalic]);
  const { onOpenParagraph, paragraphs } = props;
  const open = useMemo(() => (anchor: string) => {
    const target = markers && findParagraphTarget(paragraphs, markers, anchor);
    if (target) onOpenParagraph(target);
  }, [markers, onOpenParagraph, paragraphs]);
  const { fontSize, lineHeightMultiplier, readingFontFamily, colors, storyId, chapterIndex } = props;
  // Satırlar memo: paylaşılan ayar değişmedikçe seçim değişimi bütün bölümü yeniden çizdirmez.
  const shared = useMemo<LineShared>(() => ({
    storyId, chapterIndex, paragraphs, italicStyle: italic, selectionColor: colors.accent, colors,
    textStyle: { fontSize, lineHeight: fontSize * lineHeightMultiplier, color: colors.text, fontFamily: readingFontFamily },
  }), [chapterIndex, colors, fontSize, italic, lineHeightMultiplier, paragraphs, readingFontFamily, storyId]);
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
      <Text style={[styles.bodyText, shared.textStyle, { color: props.colors.textSecondary, fontStyle: 'italic' }]}>
        {t('reader.emptyChapter')}
      </Text>
    );
  }

  const item = (paragraph: string, index: number) => {
    const media = parseMediaToken(paragraph);
    if (media) return <StoryMedia media={media} />;
    // Emoji/noktalama ile başlayan paragrafta baş harf ayrılmaz (vekil çifti bölünmez).
    const cap = index === props.firstTextIndex && !!splitDropCap(paragraph) ? dropCap : undefined;
    // İşaretsiz paragraf boş Map yerine undefined alır: sayaçlar gelince yalnız işaretli paragraflar çizilir.
    const marks = markers?.[index]?.size ? markers[index] : undefined;
    const onOpen = marks ? open : noop;
    // Native seçilebilir metin yalnız ekranın çevresinde (bkz. useSelectableWindow).
    if (offsets && selectWindow.active.has(index)) {
      return (
        <SelectableParagraph
          shared={shared}
          text={paragraph}
          paragraph={index}
          firstLine={offsets[index] ?? 0}
          markers={marks}
          onOpen={onOpen}
          dropCap={cap}
        />
      );
    }
    return (
      <PlainParagraph
        text={paragraph}
        markers={marks}
        textStyle={shared.textStyle}
        italicStyle={italic}
        colors={colors}
        onOpen={onOpen}
        dropCap={cap}
      />
    );
  };

  // Her paragraf ölçülür (seçilebilir pencere); boşluk sarmalayıcıda, iki yolda aynı.
  // Tek paragrafın beklenmedik verisi bölümü düşürmez: o parça düz metin olarak kalır.
  return (
    <View style={styles.storyBody} onLayout={selectWindow.onBodyLayout}>
      {props.paragraphs.map((paragraph, index) => {
        // Hedef paragraf yeni anahtarla yeniden bağlanır: onLayout ölçümü kesin gelir.
        const focused = index === props.focusParagraph;
        const gap = parseMediaToken(paragraph) || (index === props.firstTextIndex && splitDropCap(paragraph));
        return (
          <View
            key={focused ? `focus-${index}` : index}
            style={gap ? undefined : gapStyle}
            onLayout={event => {
              selectWindow.onParagraphLayout(index, event);
              if (focused) props.onFocusLayout(event);
            }}
          >
            <ParagraphBoundary text={paragraph} style={[styles.bodyText, shared.textStyle]}>
              {item(paragraph, index)}
            </ParagraphBoundary>
          </View>
        );
      })}
    </View>
  );
});
