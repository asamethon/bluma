import { Text } from '@/components/ui';
import { StoryCover } from '@/components/ui/story-card/StoryCover';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { StyleSheet, View } from 'react-native';
import type { FeedStory } from '../../types';
import { coverOf } from '../../utils/feedFormat';

/** Hikâyeden alıntı: serif metin, kaynağı küçük kapakla. */
export function QuoteBlock({ text, story }: { text: string; story: FeedStory | null }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { borderLeftColor: colors.primary }]}>
      <Text variant="storyTitle" style={styles.quote}>“{text}”</Text>
      {story ? (
        <View style={styles.source}>
          <StoryCover story={coverOf(story)} radius={Radius.xs} showChapterBadge={false} style={styles.cover} />
          <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.sourceText}>
            {story.title}
            {story.author.username ? ` · @${story.author.username}` : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderLeftWidth: 2, paddingLeft: Spacing.md, paddingVertical: Spacing.xs, gap: Spacing.sm },
  quote: { fontStyle: 'italic' },
  source: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cover: { width: 22, height: 33 },
  sourceText: { flex: 1 },
});
