import { BloomMark } from '@/components/ui';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { WrappedTheme } from '../../theme';
import { WrappedColors } from '../../theme';
import type { Block, CardModel } from '../../utils/cardModel';
import { CountUpContext } from '../../hooks/useCountUp';
import { resolveCopy } from '../../utils/resolveCopy';
import { blockEnter } from './motion';
import { BigNumber, Body, Eyebrow, Rule, Stats, Title } from './parts';
import { AuthorBlock, ShelfStrip, StoryTile } from './tiles';

/** Bloklar arası dikey ritim (tasarım çerçevelerinden ölçüldü, 440pt). */
function gap(prev: Block | undefined, block: Block): number {
  if (!prev) return 0;
  if (prev.kind === 'mark') return 20;
  if (prev.kind === 'eyebrow') return block.kind === 'author' ? 20 : 14;
  if (prev.kind === 'divider') return 26;
  switch (block.kind) {
    case 'divider': return 32;
    case 'number': return prev.kind === 'number' ? 18 : 0;
    case 'title': return prev.kind === 'stats' ? 30 : 4;
    case 'story': return 28;
    case 'shelf': return 36;
    case 'stats': return 14;
    case 'body':
      if (prev.kind === 'author' || prev.kind === 'number' && prev.unitIcon && block.size === 17) return 24;
      if (prev.kind === 'number' && prev.unit) return 14;
      if (prev.kind === 'body' || prev.kind === 'story') return 18;
      return prev.kind === 'stats' ? (block.size === 15 ? 10 : 16) : 14;
    default: return 14;
  }
}

/**
 * Kart modelini çizer. Ekranda s=1; paylaşım görselinde büyütülür.
 * `hideAuthor`: paylaşım görselinde yazar adı anahtarı kapalı.
 */
export function WrappedContent({ model, theme, s = 1, hideAuthor = false, countUp = false, enter = false }: {
  model: CardModel;
  theme: WrappedTheme;
  s?: number;
  hideAuthor?: boolean;
  /** Sayılar 0→n sayar (yalnız ekranda; hareketi azalt kapalıyken). */
  countUp?: boolean;
  /**
   * Öğeler sırayla belirir (yalnız ekranda). Paylaşım görseli bunu vermez:
   * yakalanan kare her zaman bitmiş hâldir, yarım sayı ya da saydam öğe yok.
   */
  enter?: boolean;
}) {
  const { t } = useTranslation();
  const text = (line: Parameters<typeof resolveCopy>[1]) => resolveCopy(t, line);
  const center = model.align === 'center';
  const common = { theme, s, center };

  const draw = (block: Block) => {
    switch (block.kind) {
      case 'eyebrow': return <Eyebrow {...common} text={text(block.text)} badge={block.badge} />;
      case 'number': return <BigNumber {...common} value={block.value} prefix={block.prefix} size={block.size} accent={block.accent} unit={block.unit && text(block.unit)} unitIcon={block.unitIcon} />;
      case 'title': return <Title {...common} text={text(block.text)} size={block.size} />;
      case 'body': return <Body {...common} text={block.lines.map(text).join(' ')} size={block.size} />;
      case 'stats': return <Stats {...common} size={block.size} items={block.items.map(item => ({ ...item, label: text(item.label) }))} />;
      case 'story': return <StoryTile {...common} story={block.story} eyebrow={text(block.eyebrow)} meta={text(block.meta)} />;
      case 'shelf': return <ShelfStrip {...common} colors={block.colors} more={block.more} caption={text(block.caption)} />;
      case 'author': return (
        <AuthorBlock {...common} author={block.author} hidden={hideAuthor}
          hiddenName={t('wrapped.me.author.hiddenName')} hiddenSub={t('wrapped.me.author.hiddenSub')} />
      );
      case 'divider': return <Rule {...common} />;
      case 'mark': return <View style={{ alignItems: 'center' }}><BloomMark size={70 * s} color={WrappedColors.rose} coreColor={WrappedColors.honey} /></View>;
    }
  };

  return (
    <CountUpContext.Provider value={countUp}>
      {model.blocks.map((block, index) => (
        <Animated.View
          key={`${block.kind}-${index}`}
          entering={enter ? blockEnter(index, model.blocks.length) : undefined}
          style={{ marginTop: gap(model.blocks[index - 1], block) * s }}
        >
          {draw(block)}
        </Animated.View>
      ))}
    </CountUpContext.Provider>
  );
}
