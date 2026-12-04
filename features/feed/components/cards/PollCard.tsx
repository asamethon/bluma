import { Text } from '@/components/ui';
import { Ionicons } from '@expo/vector-icons';
import { alpha, Fonts, Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { feedActions } from '../../services/feedActions';
import type { FeedPoll } from '../../types';
import { pollPercents, pollRemaining } from '../../utils/feedFormat';

/** Anket: oy vermeden seçenek düğmeleri, oy verince (ya da bitince) sonuç çubukları. */
export function PollCard({ postId, poll }: { postId: string; poll: FeedPoll }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const { requireAuth } = useGuestGate();
  const isGuest = useAppSelector(s => s.auth.isGuest);
  const showResults = poll.closed || poll.myVote !== null;
  const percents = pollPercents(poll);
  const remaining = pollRemaining(poll);
  const vote = (option: number) => {
    if (isGuest) {
      requireAuth('feed');
      return;
    }
    void feedActions.vote(postId, option);
  };

  return (
    <View style={styles.root}>
      {poll.options.map((option, index) => {
        const mine = poll.myVote === index;
        return showResults ? (
          <View key={option.label} style={[styles.option, { backgroundColor: colors.surfaceVariant }]}>
            <View
              style={[
                StyleSheet.absoluteFill,
                { width: `${percents[index]}%`, backgroundColor: alpha(colors.primary, mine ? 0.22 : 0.1) },
              ]}
            />
            <View style={styles.result}>
              <Text variant="label" numberOfLines={1} style={[styles.text, styles.shrink, mine && styles.mine]}>{option.label}</Text>
              {mine ? <Ionicons name="checkmark-circle" size={15} color={colors.primary} /> : null}
            </View>
            <Text variant="label" style={[styles.text, mine && styles.mine]}>%{percents[index]}</Text>
          </View>
        ) : (
          <Pressable
            key={option.label}
            onPress={() => vote(index)}
            accessibilityRole="button"
            accessibilityLabel={t('feed.poll.option', { label: option.label })}
            style={({ pressed }) => [
              styles.option,
              {
                backgroundColor: colors.surface, borderColor: colors.borderStrong, borderWidth: borders.hair,
                opacity: pressed ? Motion.pressOpacity : 1,
              },
            ]}
          >
            <Text variant="label" color={colors.primaryDark} numberOfLines={1} style={[styles.text, styles.label]}>{option.label}</Text>
          </Pressable>
        );
      })}
      <Text variant="caption" tone="textSecondary">
        {[
          t('feed.poll.votes', { count: poll.totalVotes }),
          remaining ? t(`feed.poll.${remaining.key}`, 'count' in remaining ? { count: remaining.count } : {}) : null,
        ].filter(Boolean).join(' · ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.sm },
  option: {
    height: 44, borderRadius: Radius.md, overflow: 'hidden', flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: 14, gap: Spacing.sm,
  },
  label: { flex: 1 },
  result: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  text: { fontSize: 14 },
  mine: { fontFamily: Fonts.sansBold },
});
