import { Button, Text } from '@/components/ui';
import { StoryCover } from '@/components/ui/story-card/StoryCover';
import { categoryColor, Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useStoryMeta } from '../../hooks/useStoryMeta';
import { trackFeedStoryOpen } from '../../services/feedEvents';
import type { SuggestionReason } from '../../utils/suggestions';

type Props = { storyId: string; reason: SuggestionReason };
const EMPTY_META = { chaptersCount: 0, readingTime: 0, viewsCount: 0 };

/** Senin İçin'e serpiştirilen hikâye önerisi ("Sana öneri · Gizem sevdiğin için"). */
export const SuggestionCard = memo(function SuggestionCard({ storyId, reason }: Props) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const story = useAppSelector(s => s.story.stories.find(entry => entry.id === storyId));
  const meta = useStoryMeta(story ?? EMPTY_META);
  if (!story) return null;

  const genre = t(`genres.${story.category}`, story.category);
  const accent = categoryColor(story.category, colors.primary);
  const open = () => {
    trackFeedStoryOpen(story.id, 'suggestion');
    router.push(`/story/${story.id}/preview`);
  };

  return (
    <View style={[styles.root, { borderBottomColor: colors.border, borderBottomWidth: borders.hair }]}>
      <View style={styles.label}>
        <Ionicons name="sparkles-outline" size={14} color={colors.textSecondary} />
        <Text variant="overline" tone="textSecondary" numberOfLines={1}>
          {reason === 'r' ? t('feed.suggestion.forTaste', { genre }) : t('feed.suggestion.popular')}
        </Text>
      </View>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={story.title}
        style={({ pressed }) => [
          styles.box,
          { borderColor: colors.border, borderWidth: borders.thin, backgroundColor: colors.surface },
          { opacity: pressed ? Motion.pressOpacity : 1 },
        ]}
      >
        <StoryCover story={story} radius={Radius.sm} style={styles.cover} />
        <View style={styles.copy}>
          <Text variant="overline" color={accent} numberOfLines={1}>{genre}</Text>
          <Text variant="storyTitle" numberOfLines={2} style={styles.title}>{story.title}</Text>
          <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.handle}>
            {story.author?.username ? `@${story.author.username}` : story.author?.displayName}
          </Text>
          <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.meta}>{meta}</Text>
          <View style={styles.flex} />
          <Button label={t('feed.read')} size="sm" icon="book-outline" onPress={open} style={styles.read} />
        </View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg, paddingBottom: 18 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  box: { flexDirection: 'row', gap: 14, padding: Spacing.md, borderRadius: Radius.lg },
  cover: { width: 80, height: 120 },
  copy: { flex: 1, minWidth: 0 },
  title: { marginTop: 3, fontSize: 19, lineHeight: 25 },
  handle: { marginTop: 2 },
  meta: { marginTop: Spacing.sm },
  flex: { flex: 1 },
  read: { alignSelf: 'flex-end', marginTop: 10 },
});
