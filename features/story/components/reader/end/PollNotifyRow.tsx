import { Text } from '@/components/ui';
import { Motion, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import type { ReaderColors } from '../types';
import { endStyles as styles } from './endStyles';

type Props = { colors: ReaderColors; text: string; on: boolean; onToggle: () => void };

/** Oy verdikten sonra: sonuç sonraki bölümde, yeni bölüm çıkınca tek bildirim ("Haber ver"). */
export function PollNotifyRow({ colors, text, on, onToggle }: Props) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  return (
    <View style={[styles.notifyRow, { borderTopColor: colors.border, borderTopWidth: borders.hair }]}>
      <Text variant="caption" color={colors.textSecondary} style={styles.notifyText}>{text}</Text>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ checked: on }}
        hitSlop={6}
        style={({ pressed }) => [styles.pill, on
          ? { backgroundColor: colors.accentSoft }
          : { borderColor: colors.borderStrong, borderWidth: borders.hair },
        { opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <Ionicons name={on ? 'checkmark' : 'notifications-outline'} size={15} color={on ? colors.onAccentSoft : colors.text} />
        <Text variant="label" color={on ? colors.onAccentSoft : colors.text}>
          {t(on ? 'reader.end.pollNotifyOn' : 'reader.end.pollNotify')}
        </Text>
      </Pressable>
    </View>
  );
}
