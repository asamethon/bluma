import { Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { NativeSyntheticEvent, TextLayoutEventData } from 'react-native';
import type { Post } from '../../types';
import { BodyText } from './BodyText';

const MAX_LINES = 5;
/** Bu uzunluğun altındaki metin beş satırı geçemez; ölçüm katmanı hiç kurulmaz. */
const MEASURE_FROM = 160;

type Props = {
  body: string;
  mentions: Post['mentions'];
  /** Detayda: kısaltma yok, büyük punto. */
  full?: boolean;
};

/**
 * Gövde metni: beş satırdan uzunsa kısalır, "Devamını oku" ile açılır.
 * iOS, numberOfLines varken onTextLayout'a yalnız görünen satırları verir;
 * bu yüzden gerçek satır sayısı görünmez, kısıtsız bir kopyada ölçülür.
 */
export function PostBody({ body, mentions, full }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const measure = (event: NativeSyntheticEvent<TextLayoutEventData>) =>
    setTruncated(event.nativeEvent.lines.length > MAX_LINES);
  const open = expanded || !!full;
  const needsMeasure = !open && body.length >= MEASURE_FROM;
  return (
    <View>
      {needsMeasure ? (
        <Text variant="body" onTextLayout={measure} style={styles.ghost} accessible={false} importantForAccessibility="no-hide-descendants">
          {body}
        </Text>
      ) : null}
      <BodyText body={body} mentions={mentions} numberOfLines={open ? undefined : MAX_LINES} style={full ? styles.full : undefined} />
      {truncated && !open ? (
        <Text variant="bodyStrong" color={colors.primaryDark} onPress={() => setExpanded(true)} accessibilityRole="button">
          {t('feed.readMore')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ghost: { position: 'absolute', left: 0, right: 0, opacity: 0 },
  full: { fontSize: 17, lineHeight: 26 },
});
