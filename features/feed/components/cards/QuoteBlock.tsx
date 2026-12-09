import { Text } from '@/components/ui';
import { StoryCover } from '@/components/ui/story-card/StoryCover';
import { Fonts, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { FeedStory } from '../../types';
import { coverOf } from '../../utils/feedFormat';

/**
 * Hikâyeden alıntı (04): dolgu kutu, pembe tırnak, italik serif metin, altında kaynak.
 * `onRemove`: oluşturma ekranında alıntıyı kaldıran ×.
 */
export function QuoteBlock({ text, story, onRemove }: { text: string; story: FeedStory | null; onRemove?: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceVariant }]}>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('feed.compose.removeQuote')} style={styles.remove}>
          <Ionicons name="close" size={20} color={colors.textSecondary} />
        </Pressable>
      ) : null}
      <Text style={[styles.mark, { color: colors.bloom }]} accessible={false}>“</Text>
      <Text style={styles.quote}>{text}</Text>
      {story ? (
        <View style={styles.source}>
          <StoryCover story={{ ...coverOf(story), isCompleted: false }} radius={4} showChapterBadge={false} style={styles.cover} />
          <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.sourceText}>
            <Text variant="label">{story.title}</Text>
            {story.author.username ? ` · @${story.author.username}` : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingVertical: 14, paddingHorizontal: Spacing.lg, borderRadius: Radius.md },
  mark: { fontFamily: Fonts.serif, fontSize: 40, lineHeight: 48, height: 26, marginTop: -4 },
  quote: { fontFamily: Fonts.serifItalic, fontSize: 18, lineHeight: 28 },
  source: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: 10 },
  cover: { width: 22, height: 33 },
  remove: { position: 'absolute', top: 10, right: 10, zIndex: 1 },
  sourceText: { flex: 1 },
});
