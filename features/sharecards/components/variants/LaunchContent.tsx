import { categoryColor, CategoryMeta, Fonts } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import type { CardStory } from '../../types';
import { cardFont } from '../../utils/lineHeight';
import { upper } from '../../utils/upper';
import { CardCover } from '../CardCover';
import { useCard } from '../cardContext';
import { cardType } from './cardType';

type Props = { story: CardStory; category: string; author: string; tagline?: string; chapters?: number };

/** Lansman: kapak, "Şimdi Bluma'da · Tür", serif başlık, yazar, tek satır tanıtım. */
export function LaunchContent({ story, category, author, tagline, chapters }: Props) {
  const { t } = useTranslation();
  const { px, palette, format } = useCard();
  const type = cardType(px, palette);
  const compact = format === 'post';
  const genre = t(CategoryMeta[category]?.label || 'genres.other');
  return (
    <>
      <CardCover uri={story.coverImage} width={compact ? 82 : 115} chapters={chapters} />
      <Text style={[type.eyebrow, { color: categoryColor(category), marginTop: px(compact ? 12 : 18) }]} numberOfLines={1}>
        {upper(t('shareCards.launch.nowOn', { genre }))}
      </Text>
      <Text
        style={[type.title, { ...cardFont(px, compact ? 24 : 29, 'serif'), marginTop: px(4) }]}
        numberOfLines={2}
      >
        {story.title}
      </Text>
      <Text style={[type.caption, { marginTop: px(4) }]} numberOfLines={1}>{t('launch.byAuthor', { author })}</Text>
      {!compact && tagline ? (
        <Text
          style={{
            fontFamily: Fonts.serifItalic, ...cardFont(px, 13.3, 'serif'), color: palette.ink,
            textAlign: 'center', marginTop: px(11), maxWidth: px(211),
          }}
          numberOfLines={2}
        >
          {tagline}
        </Text>
      ) : null}
    </>
  );
}
