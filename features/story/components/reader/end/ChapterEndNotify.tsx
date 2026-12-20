import { Text } from '@/components/ui';
import { Motion, useTheme } from '@/constants/theme';
import type { Story } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useChapterEndNotify } from '../../../hooks/useChapterEndNotify';
import type { ReaderColors } from '../types';
import { endStyles as styles } from './endStyles';

type Props = { story: Story; colors: ReaderColors; countdownShown: boolean };

/**
 * "Yeni bölüm gelince haber verelim mi?" — bitmemiş hikâyede, abone olmayan
 * okura (en kritik an: son yayınlanan bölümün sonu). Anketin "Haber ver"
 * satırıyla aynı dil: metin + hap düğme. Abone ama bildirim cihaza tam
 * ulaşmıyorsa düğme izni açar.
 */
export function ChapterEndNotify({ story, colors, countdownShown }: Props) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  const { mode, press } = useChapterEndNotify(story, countdownShown);
  if (mode === 'hidden') return null;
  const on = mode === 'on';

  return (
    <View style={[styles.notifyRow, styles.subscribeRow, { borderColor: colors.border, borderTopWidth: borders.hair, borderBottomWidth: borders.hair }]}>
      <Text variant="caption" color={colors.textSecondary} style={styles.notifyText}>
        {t(mode === 'upgrade' ? 'reader.end.subscribeUpgrade' : on ? 'reader.end.subscribedText' : 'reader.end.subscribeText')}
      </Text>
      <Pressable
        onPress={press}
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
          {t(mode === 'upgrade' ? 'reader.end.subscribeEnable' : on ? 'reader.end.subscribeOn' : 'reader.end.subscribe')}
        </Text>
      </Pressable>
    </View>
  );
}
