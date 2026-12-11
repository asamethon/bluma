import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import type { CardStory, MilestoneMetric } from '../../types';
import { cardFont } from '../../utils/lineHeight';
import { upper } from '../../utils/upper';
import { CardCover } from '../CardCover';
import { useCard } from '../cardContext';
import { cardType } from './cardType';

type Props = { metric: MilestoneMetric; value: number; author: string; handle?: string; story?: CardStory };

export const formatCount = (value: number) => new Intl.NumberFormat(i18n.language).format(value);

/** Dönüm noktası: okur (hikâye + kapak), takipçi, bölüm. Büyük rakam serif. */
export function MilestoneContent({ metric, value, author, handle, story }: Props) {
  const { t } = useTranslation();
  const { px, palette } = useCard();
  const type = cardType(px, palette);
  const count = formatCount(value);

  if (metric === 'readers') {
    return (
      <>
        {story ? <Text style={type.eyebrow} numberOfLines={1}>{upper(story.title)}</Text> : null}
        <Text style={[type.hero, cardFont(px, 87, 'figure')]} adjustsFontSizeToFit numberOfLines={1}>{count}</Text>
        <Text style={type.headline}>{t('shareCards.milestone.readersLabel')}</Text>
        {story ? <View style={{ marginTop: px(18) }}><CardCover uri={story.coverImage} width={77} /></View> : null}
        <Text style={[type.caption, { marginTop: px(11) }]} numberOfLines={1}>
          {t('shareCards.milestone.byline', { author: handle ? `@${handle}` : author })}
        </Text>
      </>
    );
  }

  const followers = metric === 'followers';
  return (
    <>
      <Text style={[type.hero, cardFont(px, 78, 'figure')]} adjustsFontSizeToFit numberOfLines={1}>
        {followers ? count : `${count}.`}
      </Text>
      <Text style={type.headline}>
        {t(followers ? 'shareCards.milestone.followersLabel' : 'shareCards.milestone.chaptersLabel', { value: count })}
      </Text>
      <Text style={[type.caption, { marginTop: px(11) }]}>
        {t(followers ? 'shareCards.milestone.followersBody' : 'shareCards.milestone.chaptersBody', { value: count })}
      </Text>
    </>
  );
}
