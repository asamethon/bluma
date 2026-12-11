import { Fonts } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { upper } from '../../utils/upper';
import { useCard } from '../cardContext';

type Props = { question: string; answer: string; author: string; asker?: string; storyTitle?: string };

const AVATAR = { bg: 'rgba(67,99,216,0.16)', ink: '#4363D8' } as const;

/** Soru-Cevap: soru kutusu, serif yanıt, yazarın künyesi. Soran anonimse adı yok. */
export function QAContent({ question, answer, author, asker, storyTitle }: Props) {
  const { t } = useTranslation();
  const { px, palette } = useCard();
  return (
    <>
      <View style={{ width: '100%', backgroundColor: palette.surface, borderRadius: px(11), padding: px(13) }}>
        <Text
          style={{
            fontFamily: Fonts.sansBold, fontSize: px(8.3), lineHeight: px(11.5), letterSpacing: px(1),
            color: palette.muted,
          }}
          numberOfLines={1}
        >
          {upper(asker ? t('shareCards.qa.namedAsked', { name: asker }) : t('shareCards.qa.anonAsked'))}
        </Text>
        <Text
          style={{ fontFamily: Fonts.sansSemiBold, fontSize: px(12.8), lineHeight: px(17.9), color: palette.ink, marginTop: px(4) }}
          numberOfLines={4}
        >
          {question}
        </Text>
      </View>
      <Text
        style={{
          width: '100%', fontFamily: Fonts.serifRegular, fontSize: px(16.7), lineHeight: px(24.2),
          color: palette.ink, marginTop: px(16),
        }}
        numberOfLines={8}
      >
        {answer}
      </Text>
      <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: px(7), marginTop: px(16) }}>
        <View
          style={{
            width: px(24), height: px(24), borderRadius: px(12), backgroundColor: AVATAR.bg,
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Text style={{ fontFamily: Fonts.sansBold, fontSize: px(10), lineHeight: px(13), color: AVATAR.ink }}>
            {author.trim().charAt(0).toLocaleUpperCase()}
          </Text>
        </View>
        <Text style={{ fontFamily: Fonts.sansSemiBold, fontSize: px(11.1), lineHeight: px(15), color: palette.ink }}>{author}</Text>
        <Text style={{ flex: 1, fontFamily: Fonts.sansRegular, fontSize: px(10.6), lineHeight: px(15), color: palette.muted }} numberOfLines={1}>
          {storyTitle ? t('shareCards.qa.authorOf', { title: storyTitle }) : t('shareCards.qa.author')}
        </Text>
      </View>
    </>
  );
}
