import { Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { NativeSyntheticEvent, TextLayoutEventData } from 'react-native';
import { splitBody } from '../../utils/bodyTokens';

const MAX_LINES = 5;
/** Bu uzunluğun altındaki metin beş satırı geçemez; ölçüm katmanı hiç kurulmaz. */
const MEASURE_FROM = 160;

/**
 * Gövde metni: beş satırdan uzunsa kısalır, "Devamını oku" ile açılır.
 * iOS, numberOfLines varken onTextLayout'a yalnız görünen satırları verir;
 * bu yüzden gerçek satır sayısı görünmez, kısıtsız bir kopyada ölçülür.
 */
export function PostBody({ body }: { body: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const measure = (event: NativeSyntheticEvent<TextLayoutEventData>) =>
    setTruncated(event.nativeEvent.lines.length > MAX_LINES);
  const needsMeasure = !expanded && body.length >= MEASURE_FROM;
  return (
    <View>
      {needsMeasure ? (
        <Text variant="body" onTextLayout={measure} style={styles.ghost} accessible={false} importantForAccessibility="no-hide-descendants">
          {body}
        </Text>
      ) : null}
      <Text variant="body" numberOfLines={expanded ? undefined : MAX_LINES}>
        {splitBody(body, { mentions: false }).map((part, index) =>
          part.kind === 'tag' ? (
            <Text key={index} variant="bodyStrong" color={colors.primaryDark}>{part.text}</Text>
          ) : (
            part.text
          ),
        )}
      </Text>
      {truncated && !expanded ? (
        <Text variant="bodyStrong" color={colors.primaryDark} onPress={() => setExpanded(true)} accessibilityRole="button">
          {t('feed.readMore')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ghost: { position: 'absolute', left: 0, right: 0, opacity: 0 },
});
