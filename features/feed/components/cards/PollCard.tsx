import { Text } from '@/components/ui';
import { alpha, Motion, Radius, Spacing, useTheme } from '@/constants/theme';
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
            <Text variant={mine ? 'label' : 'body'} numberOfLines={1} style={styles.label}>{option.label}</Text>
            <Text variant="label" tone={mine ? 'primary' : 'textSecondary'}>%{percents[index]}</Text>
          </View>
        ) : (
          <Pressable
            key={option.label}
            onPress={() => vote(index)}
            accessibilityRole="button"
            accessibilityLabel={t('feed.poll.option', { label: option.label })}
            style={({ pressed }) => [
              styles.option,
              { borderColor: colors.primary, borderWidth: borders.thin, opacity: pressed ? Motion.pressOpacity : 1 },
            ]}
          >
            <Text variant="label" tone="primary" numberOfLines={1} style={styles.label}>{option.label}</Text>
          </Pressable>
        );
      })}
      <Text variant="caption" tone="textLight">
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
    minHeight: 40, borderRadius: Radius.md, overflow: 'hidden', flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: Spacing.md, gap: Spacing.sm,
  },
  label: { flex: 1 },
});
