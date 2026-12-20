import { Text } from '@/components/ui';
import { Motion, useTheme } from '@/constants/theme';
import type { Story } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useChapterEndNotify } from '../../../hooks/useChapterEndNotify';
import type { ChapterEndNotifyMode } from '../../../utils/chapterEndNotify';
import type { ReaderColors } from '../types';
import { endStyles as styles } from './endStyles';

type Props = { story: Story; colors: ReaderColors; countdownShown: boolean };

const COPY = {
  offer: { text: 'reader.end.subscribeText', pill: 'reader.end.subscribe', icon: 'notifications-outline' },
  upgrade: { text: 'reader.end.subscribeUpgrade', pill: 'reader.end.subscribeEnable', icon: 'notifications-outline' },
  on: { text: 'reader.end.subscribedText', pill: 'reader.end.subscribeOn', icon: 'checkmark' },
  off: { text: 'reader.end.unsubscribedText', pill: 'reader.end.subscribeAgain', icon: 'notifications-off-outline' },
} as const satisfies Record<Exclude<ChapterEndNotifyMode, 'hidden'>, { text: string; pill: string; icon: keyof typeof Ionicons.glyphMap }>;

/**
 * "Yeni bölüm gelince haber verelim mi?" — bitmemiş hikâyede, abone olmayan
 * okura (en kritik an: son yayınlanan bölümün sonu). Anketin "Haber ver"
 * satırıyla aynı dil: metin + hap düğme. Abone ama bildirim cihaza tam
 * ulaşmıyorsa düğme izni açar. Kapatan okura dürüst hâl: bu hikâyeden artık
 * bildirim gelmez (hikâye susturuldu), düğme geri açar.
 */
export function ChapterEndNotify({ story, colors, countdownShown }: Props) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  const { mode, press } = useChapterEndNotify(story, countdownShown);
  if (mode === 'hidden') return null;
  const on = mode === 'on';
  const copy = COPY[mode];

  return (
    <View style={[styles.notifyRow, styles.subscribeRow, { borderColor: colors.border, borderTopWidth: borders.hair, borderBottomWidth: borders.hair }]}>
      <Text variant="caption" color={colors.textSecondary} style={styles.notifyText}>
        {t(copy.text)}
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
        <Ionicons name={copy.icon} size={15} color={on ? colors.onAccentSoft : colors.text} />
        <Text variant="label" color={on ? colors.onAccentSoft : colors.text}>{t(copy.pill)}</Text>
      </Pressable>
    </View>
  );
}
