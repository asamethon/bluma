import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { Story } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useStoryNextChapter } from '../../hooks/useStoryNextChapter';
import { compactRemaining, publishLabelParts } from '../../utils/countdown';

/**
 * Hikâye sayfasında künyenin altındaki sıradaki bölüm bandı (#49): "Prömiyer ·
 * Cuma 21:00 / 12. Bölüm: Üçüncü Durak / 2 gün 4 sa kaldı · 42 kişi bekliyor /
 * Hatırlat". Prömiyersiz planda etiket yalnız saat. Bekleyen 3'ün altındaysa
 * "İlk haberdar olanlardan ol". Yazar kendi hikâyesinde Hatırlat görmez.
 */
function NextChapterBannerView({ story }: { story: Story }) {
  const { t, i18n } = useTranslation();
  const { colors, borders } = useTheme();
  const plan = useStoryNextChapter(story);
  const isAuthor = useAppSelector(state => !!state.auth.user?.id && state.auth.user.id === story.authorId);
  const { info, status } = plan;
  if (!info) return null;

  const label = publishLabelParts(info.publishAt, plan.now, i18n.language);
  const when = label.day === 'today' || label.day === 'tomorrow'
    ? t(`reader.countdown.${label.day}`, { time: label.time })
    : t('reader.countdown.onDay', { day: label.dayText, time: label.time });
  const overline = (info.premiere ? t('reader.countdown.premiereAt', { when }) : when).toLocaleUpperCase(i18n.language);
  const chapter = t('story.chapterN', { number: info.number });
  const heading = info.title ? `${chapter}: ${info.title}` : chapter;
  const left = compactRemaining(plan.remainingMs)
    .map(part => `${part.value} ${t(`reader.countdown.unit.${part.unit}`)}`).join(' ');
  const waiting = status
    ? status.waiting === null ? t('reader.countdown.beFirst') : t('reader.countdown.waiting', { count: status.waiting })
    : null;
  const caption = [plan.counting ? t('storyPage.nextChapter.left', { time: left }) : t('reader.countdown.arriving'), waiting]
    .filter(Boolean).join(' · ');
  const on = !!status?.reminded;

  return (
    <View
      style={[styles.card, { borderColor: colors.border, borderWidth: borders.hair, backgroundColor: colors.surface }]}
      testID="next-chapter-banner"
    >
      <View style={styles.copy} accessible accessibilityLabel={`${overline}. ${heading}. ${caption}`}>
        <View style={styles.when}>
          <Ionicons name={info.premiere ? 'sparkles' : 'time-outline'} size={12} color={colors.primary} />
          <Text variant="overline" color={colors.primary} numberOfLines={1} style={styles.shrink}>{overline}</Text>
        </View>
        <Text variant="storyTitle" numberOfLines={2}>{heading}</Text>
        <Text variant="caption" tone="textSecondary" numberOfLines={2}>{caption}</Text>
      </View>
      {status && !isAuthor && (
        <Pressable
          onPress={() => plan.toggleReminder('story_page')}
          accessibilityRole="button"
          accessibilityState={{ checked: on }}
          hitSlop={6}
          style={({ pressed }) => [styles.pill, on
            ? { backgroundColor: alpha(colors.primary, 0.14) }
            : { borderColor: colors.borderStrong, borderWidth: borders.hair },
          { opacity: pressed ? Motion.pressOpacity : 1 }]}
        >
          <Ionicons name={on ? 'checkmark' : 'notifications-outline'} size={15} color={on ? colors.primary : colors.text} />
          <Text variant="label" color={on ? colors.primary : colors.text}>
            {t(on ? 'reader.countdown.remindedShort' : 'reader.countdown.remind')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export const NextChapterBanner = memo(NextChapterBannerView);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    marginHorizontal: Spacing.screenX, marginBottom: Spacing.xl, padding: Spacing.md, borderRadius: Radius.lg,
  },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  pill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 36, paddingHorizontal: Spacing.md, borderRadius: Radius.md,
  },
});
