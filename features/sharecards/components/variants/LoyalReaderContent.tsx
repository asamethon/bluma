import { Fonts } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { LOYAL_GOLD } from '../../palette';
import type { CardStory } from '../../types';
import { upper } from '../../utils/upper';
import { CardCover } from '../CardCover';
import { useCard } from '../cardContext';
import { cardType } from './cardType';

/** Sadık Okur: kapak, bal rengi rozet, "Hikâye / Sadık Okuru", okurun adı. */
export function LoyalReaderContent({ story, reader }: { story: CardStory; reader: string }) {
  const { t } = useTranslation();
  const { px, palette } = useCard();
  const type = cardType(px, palette);
  return (
    <>
      <CardCover uri={story.coverImage} width={106} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(4), marginTop: px(18) }}>
        <Ionicons name="ribbon-outline" size={px(10)} color={LOYAL_GOLD} />
        <Text style={[type.eyebrow, { color: LOYAL_GOLD }]}>{upper(t('shareCards.tag.loyal'))}</Text>
      </View>
      <Text style={[type.title, { fontSize: px(27), lineHeight: px(34), marginTop: px(4) }]} numberOfLines={2}>
        {story.title}
      </Text>
      <Text style={[type.title, { fontFamily: Fonts.serif, fontSize: px(27), lineHeight: px(34) }]}>
        {t('shareCards.loyal.title')}
      </Text>
      <Text style={[type.caption, { marginTop: px(9) }]} numberOfLines={2}>
        {t('shareCards.loyal.byline', { reader })}
      </Text>
    </>
  );
}
