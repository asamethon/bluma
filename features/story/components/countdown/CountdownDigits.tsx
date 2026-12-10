import { Text } from '@/components/ui';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { countdownParts } from '../../utils/countdown';
import { countdownStyles as styles } from './countdownStyles';
import type { CountdownPalette } from './types';

type Props = { palette: CountdownPalette; remainingMs: number };

/** "2 gün 04 sa 31 dk" (bir günden kısa: "3 sa 05 dk 07 sn"); rakamlar sabit genişlikte. */
export function CountdownDigits({ palette, remainingMs }: Props) {
  const { t } = useTranslation();
  const parts = countdownParts(remainingMs);
  return (
    <View style={styles.digits}>
      {parts.map(part => (
        <View key={part.unit} style={styles.digit}>
          <Text variant="heading" color={palette.text} style={styles.digitValue}>{part.value}</Text>
          <Text variant="caption" color={palette.textSecondary}>{t(`reader.countdown.unit.${part.unit}`)}</Text>
        </View>
      ))}
    </View>
  );
}
