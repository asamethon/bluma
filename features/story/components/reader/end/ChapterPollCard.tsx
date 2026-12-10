import { Text } from '@/components/ui';
import { Fonts, Motion, alpha, useTheme } from '@/constants/theme';
import { pollPercents } from '@/features/feed/utils/feedFormat';
import type { ChapterPoll } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { pollHasResults } from '../../../utils/chapterPoll';
import type { ReaderColors } from '../types';
import { endStyles as styles } from './endStyles';
import { PollNotifyRow } from './PollNotifyRow';

type Props = {
  poll: ChapterPoll;
  colors: ReaderColors;
  /** Okunan bölümün 1 tabanlı numarası; sonuç sonraki bölümde açıklanır. */
  chapterNumber: number;
  authorName: string;
  onVote: (option: number) => void;
  onToggleNotify: () => void;
};

/**
 * Bölüm sonu anketi ("Yazarın sorusu"). Oy yokken seçenek düğmeleri; oy
 * verilince (ya da anket kapanınca) Akış anketinin sonuç çubukları. Açık
 * ankette oy veren "Haber ver" ile sonucun açıklanmasını bekler.
 */
export function ChapterPollCard({ poll, colors, chapterNumber, authorName, onVote, onToggleNotify }: Props) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  const results = pollHasResults(poll);
  const percents = pollPercents(poll);
  const status = poll.closed ? t('reader.end.pollClosed') : t('reader.end.pollOpenUntil', { number: chapterNumber + 1 });

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borders.hair }]}>
      <View style={styles.pollHead}>
        <Ionicons name="reorder-three-outline" size={15} color={colors.accent} />
        <Text variant="overline" color={colors.accent}>{t('reader.end.pollTitle')}</Text>
      </View>
      <Text variant="storyTitle" color={colors.text} style={styles.question}>
        {poll.question}
      </Text>
      {poll.options.map((option, index) => {
        const mine = poll.myVote === index;
        if (results) {
          return (
            <View key={option.label} style={[styles.option, { backgroundColor: colors.surfaceVariant }]}>
              <View
                style={[StyleSheet.absoluteFill, {
                  width: `${percents[index]}%`, backgroundColor: alpha(colors.accent, mine ? 0.24 : 0.1),
                }]}
              />
              <View style={styles.result}>
                <Text variant="label" color={colors.text} numberOfLines={2} style={[styles.shrink, mine && bold]}>
                  {option.label}
                </Text>
                {mine && <Ionicons name="checkmark" size={16} color={colors.accent} />}
              </View>
              <Text variant="label" color={colors.text} style={mine && bold}>%{percents[index]}</Text>
            </View>
          );
        }
        // Oy gönderildi ama sayılar henüz gelmedi: seçim işaretli, diğerleri kapalı.
        const pending = poll.myVote !== null;
        return (
          <Pressable
            key={option.label}
            disabled={pending || poll.closed}
            onPress={() => onVote(index)}
            accessibilityRole="button"
            accessibilityLabel={t('feed.poll.option', { label: option.label })}
            accessibilityState={{ selected: mine, disabled: pending }}
            style={({ pressed }) => [styles.option, {
              backgroundColor: mine ? colors.accentSoft : 'transparent',
              borderColor: mine ? colors.accent : colors.borderStrong,
              borderWidth: borders.hair,
              opacity: pressed ? Motion.pressOpacity : 1,
            }]}
          >
            <Text variant="label" color={colors.accent} numberOfLines={2} style={styles.optionLabel}>{option.label}</Text>
            {mine && <Ionicons name="checkmark" size={16} color={colors.accent} />}
          </Pressable>
        );
      })}
      <Text variant="caption" color={colors.textSecondary}>
        {`${t('feed.poll.votes', { count: poll.totalVotes })} · ${status}`}
      </Text>
      {poll.myVote !== null && !poll.closed && (
        <PollNotifyRow
          colors={colors}
          text={t('reader.end.pollReveal', { name: authorName, number: chapterNumber + 1 })}
          on={poll.notify}
          onToggle={onToggleNotify}
        />
      )}
    </View>
  );
}

const bold = { fontFamily: Fonts.sansBold };
