import { Button, Text } from '@/components/ui';
import { StoryCover } from '@/components/ui/story-card/StoryCover';
import { categoryColor, Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { formatCount } from '@/utils/format';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { FeedStory, Post } from '../../types';
import { coverOf } from '../../utils/feedFormat';

type Props = {
  story: FeedStory;
  /** Yeni bölüm olayında bölüm satırı. */
  chapter?: Post['chapter'];
  /** Olay kartlarında "Oku" düğmesi. */
  withRead?: boolean;
};

/** Gönderiye iliştirilmiş hikâye ya da bölüm (StoryAttachment). +18'de kapak örtülü, işaret görünür. */
export function StoryAttachment({ story, chapter, withRead }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const open = () => router.push(`/story/${story.id}/preview`);
  const accent = categoryColor(story.category ?? undefined, colors.primary);
  const meta = [
    t('feed.storyChapters', { count: story.chaptersCount }),
    t('feed.storyViews', { views: formatCount(story.viewsCount) }),
  ].join(' · ');

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={story.title}
      style={({ pressed }) => [styles.root, { opacity: pressed ? Motion.pressOpacity : 1 }]}
    >
      <View>
        <StoryCover story={coverOf(story)} radius={Radius.sm} style={styles.cover} />
        {story.isAdult ? (
          <View
            style={[StyleSheet.absoluteFill, styles.veil, { backgroundColor: colors.surfaceVariant }]}
            accessibilityLabel={t('feed.adultCover')}
          >
            <Text variant="label" tone="error">18+</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.copy}>
        {story.category ? (
          <Text variant="labelSm" color={accent} numberOfLines={1}>{t(`genres.${story.category}`, story.category)}</Text>
        ) : null}
        <Text variant="storyTitle" numberOfLines={2}>{story.title}</Text>
        {chapter?.number ? (
          <Text variant="caption" numberOfLines={1}>
            {chapter.title
              ? t('feed.chapterTitle', { number: chapter.number, title: chapter.title })
              : t('feed.chapterNumber', { number: chapter.number })}
          </Text>
        ) : (
          <Text variant="caption" tone="textSecondary" numberOfLines={1}>
            {story.author.username ? `@${story.author.username}` : story.author.displayName}
          </Text>
        )}
        <Text variant="caption" tone="textLight" numberOfLines={1}>{meta}</Text>
        {withRead ? <Button label={t('feed.read')} size="sm" onPress={open} style={styles.read} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  cover: { width: 64, height: 96 },
  veil: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.sm },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  read: { alignSelf: 'flex-start', marginTop: Spacing.sm },
});
