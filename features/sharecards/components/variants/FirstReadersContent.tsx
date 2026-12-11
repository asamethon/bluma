import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import type { CardStory } from '../../types';
import { upper } from '../../utils/upper';
import { CardCover } from '../CardCover';
import { useCard } from '../cardContext';
import { cardType } from './cardType';

type Props = { story: CardStory; rank: number; chapter: number; premiere: string };

/** İlk okurlardan: prömiyer künyesi, "#17", hangi bölümü bitirdiği, küçük kapak. */
export function FirstReadersContent({ story, rank, chapter, premiere }: Props) {
  const { t } = useTranslation();
  const { px, palette } = useCard();
  const type = cardType(px, palette);
  return (
    <>
      <Text style={type.eyebrow} numberOfLines={1}>{upper(t('shareCards.firstReaders.eyebrow', { when: premiere }))}</Text>
      <Text style={[type.hero, { fontSize: px(71), lineHeight: px(82) }]} numberOfLines={1}>#{rank}</Text>
      <Text style={type.headline}>{t('shareCards.tag.firstReaders')}</Text>
      <Text style={[type.caption, { lineHeight: px(16.1), marginTop: px(9) }]} numberOfLines={3}>
        {t('shareCards.firstReaders.body', { title: story.title, chapter })}
      </Text>
      <View style={{ marginTop: px(16) }}><CardCover uri={story.coverImage} width={57} /></View>
    </>
  );
}
