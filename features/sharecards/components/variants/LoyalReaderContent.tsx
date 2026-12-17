import { Ionicons } from '@expo/vector-icons';
import { nameParams } from '@/features/questions/utils/text';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import type { CardStory } from '../../types';
import { cardFont } from '../../utils/lineHeight';
import { upper } from '../../utils/upper';
import { CardCover } from '../CardCover';
import { useCard } from '../cardContext';
import { cardType } from './cardType';

/** Sadık Okur: kapak, bal rengi rozet, "Hikâye / Sadık Okuru", okurun adı. */
export function LoyalReaderContent({ story, reader }: { story: CardStory; reader: string }) {
  const { t, i18n } = useTranslation();
  const { px, palette } = useCard();
  const type = cardType(px, palette);
  return (
    <>
      <CardCover uri={story.coverImage} width={106} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(4), marginTop: px(18) }}>
        <Ionicons name="ribbon-outline" size={px(10)} color={palette.honey} />
        <Text style={[type.eyebrow, { color: palette.honey }]}>{upper(t('shareCards.tag.loyal'))}</Text>
      </View>
      <Text style={[type.title, { ...cardFont(px, 27, 'serif'), marginTop: px(4) }]} numberOfLines={2}>
        {/* Türkçede "Son Tren’in / Sadık Okuru" (tasarım); öbür dillerde başlık olduğu gibi. */}
        {nameParams(story.title, i18n.language).nameOf}
      </Text>
      <Text style={[type.title, cardFont(px, 27, 'serif')]}>
        {t('shareCards.loyal.title')}
      </Text>
      <Text style={[type.caption, { marginTop: px(9) }]} numberOfLines={2}>
        {t('shareCards.loyal.byline', { reader })}
      </Text>
    </>
  );
}
