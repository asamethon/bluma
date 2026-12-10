import { Avatar, Text } from '@/components/ui';
import { Motion, useTheme } from '@/constants/theme';
import type { NextChapterStatus } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { countdownStyles as styles } from './countdownStyles';
import type { CountdownPalette } from './types';

type Props = { palette: CountdownPalette; status: NextChapterStatus; onToggle: () => void };

/**
 * Kartın alt satırı: "42 kişi bekliyor" (avatarlar yalnız takip ettiklerinden;
 * 3'ten az bekleyende sayı yok, davet cümlesi) ve "Hatırlat / Hatırlatma kuruldu".
 */
export function ReminderRow({ palette, status, onToggle }: Props) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  const on = status.reminded;
  return (
    <View style={styles.footer}>
      <View style={styles.waiting}>
        {status.waitingAvatars.length > 0 && (
          <View style={styles.avatars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {status.waitingAvatars.map((user, index) => (
              <View
                key={user.id}
                style={[styles.avatarRing, { borderColor: palette.surface }, index > 0 && styles.avatarOverlap]}
              >
                <Avatar uri={user.profileImage ?? undefined} name={user.displayName || user.username || '?'} size={22} />
              </View>
            ))}
          </View>
        )}
        <Text variant="caption" color={palette.textSecondary} numberOfLines={1} style={styles.shrink}>
          {status.waiting === null
            ? t('reader.countdown.beFirst')
            : t('reader.countdown.waiting', { count: status.waiting })}
        </Text>
      </View>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ checked: on }}
        hitSlop={6}
        style={({ pressed }) => [styles.pill, on
          ? { backgroundColor: palette.accentSoft }
          : { borderColor: palette.borderStrong, borderWidth: borders.hair },
        { opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <Ionicons name={on ? 'checkmark' : 'notifications-outline'} size={15} color={on ? palette.onAccentSoft : palette.text} />
        <Text variant="label" color={on ? palette.onAccentSoft : palette.text}>
          {t(on ? 'reader.countdown.reminded' : 'reader.countdown.remind')}
        </Text>
      </Pressable>
    </View>
  );
}
