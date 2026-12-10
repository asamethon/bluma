import { Text } from '@/components/ui';
import { StoryCover, type CoverStory } from '@/components/ui/story-card/StoryCover';
import { Radius, useTheme } from '@/constants/theme';
import type { NextChapterStatus } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { publishLabelParts } from '../../utils/countdown';
import { CountdownDigits } from './CountdownDigits';
import { countdownStyles as styles } from './countdownStyles';
import { ReminderRow } from './ReminderRow';
import type { CountdownPalette } from './types';

type Props = {
  palette: CountdownPalette;
  /** Kapak (rozet planlı bölümün sırasını gösterir). */
  cover: CoverStory;
  number: number;
  title: string;
  publishAt: number;
  premiere: boolean;
  /** Sunucu saatine göre şimdi. */
  now: number;
  /** Hatırlatma durumu; null ise satır çizilmez (sunucuda plan yok, süre doldu). */
  status: NextChapterStatus | null;
  onToggleReminder: () => void;
};

/**
 * Prömiyer / planlı bölüm geri sayımı (bileşen #15; okuyucu bölüm sonu, Tur 1'de
 * Akış olay kartı). Yayın saati okuyanın yerel saatinde, kalan süre sunucu
 * saatiyle. Süre dolup bölüm henüz gelmediyse rakamların yerine "birazdan".
 */
export function CountdownCard({ palette, cover, number, title, publishAt, premiere, now, status, onToggleReminder }: Props) {
  const { t, i18n } = useTranslation();
  const { borders } = useTheme();
  const remaining = publishAt - now;
  const label = publishLabelParts(publishAt, now, i18n.language);
  const when = label.day === 'today' || label.day === 'tomorrow'
    ? t(`reader.countdown.${label.day}`, { time: label.time })
    : t('reader.countdown.onDay', { day: label.dayText, time: label.time });
  const heading = `${number}. ${title || t('story.chapterN', { number })}`;

  return (
    <View style={styles.wrap}>
      <Text variant="overline" color={palette.textSecondary}>{t('reader.countdown.upNext')}</Text>
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: borders.hair }]}>
        <View style={styles.row} accessible accessibilityLabel={`${heading}. ${premiere ? t('reader.countdown.premiereAt', { when }) : when}`}>
          <StoryCover story={{ ...cover, chaptersCount: number, isCompleted: false }} radius={Radius.sm} style={styles.cover} />
          <View style={styles.body}>
            <View style={styles.when}>
              <Ionicons name={premiere ? 'sparkles' : 'time-outline'} size={13} color={palette.accent} />
              <Text variant="overline" color={palette.accent} numberOfLines={1} style={styles.shrink}>
                {premiere ? t('reader.countdown.premiereAt', { when }) : when}
              </Text>
            </View>
            <Text variant="storyTitle" color={palette.text} numberOfLines={2}>{heading}</Text>
            {remaining > 0
              ? <CountdownDigits palette={palette} remainingMs={remaining} />
              : <Text variant="caption" color={palette.textSecondary}>{t('reader.countdown.arriving')}</Text>}
          </View>
        </View>
        {remaining > 0 && status && <ReminderRow palette={palette} status={status} onToggle={onToggleReminder} />}
      </View>
    </View>
  );
}
